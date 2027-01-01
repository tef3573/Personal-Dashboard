import Foundation
import HealthKit

extension Metric {
    var sampleType: HKQuantityType? {
        switch self {
        case .steps: return HKQuantityType(.stepCount)
        case .energy: return HKQuantityType(.activeEnergyBurned)
        case .distance: return HKQuantityType(.distanceWalkingRunning)
        case .workouts: return nil
        }
    }

    var healthUnit: HKUnit {
        switch self {
        case .steps: return .count()
        case .energy: return .kilocalorie()
        case .distance: return .meter()
        case .workouts: return .count()
        }
    }
}

struct HealthReader {
    private let store = HKHealthStore()
    var available: Bool { HKHealthStore.isHealthDataAvailable() }

    func authorize(_ metrics: Set<Metric>) async throws {
        var types = Set<HKObjectType>(metrics.compactMap { $0.sampleType })
        if metrics.contains(.workouts) { types.insert(HKObjectType.workoutType()) }
        try await HealthAccess.prepare(metrics, available: available, status: {
            switch try await store.statusForAuthorizationRequest(toShare: [], read: types) {
            case .unnecessary: return .unnecessary
            case .shouldRequest: return .needed
            default: return .unknown
            }
        }, request: {
            try await store.requestAuthorization(toShare: [], read: types)
        })
    }

    private func filter(_ day: Date) -> NSPredicate {
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: day)
        let end = calendar.date(byAdding: .day, value: 1, to: start)!
        return HKQuery.predicateForSamples(withStart: start, end: min(end, Date()), options: .strictStartDate)
    }

    func totals(for day: Date, scope: Set<Metric>) async throws -> [Metric: Double] {
        var values: [Metric: Double] = [:]
        for metric in Metric.quantities where scope.contains(metric) {
            guard let type = metric.sampleType else { continue }
            let query = HKStatisticsQueryDescriptor(
                predicate: .quantitySample(type: type, predicate: filter(day)),
                options: .cumulativeSum
            )
            do {
                let result = try await query.result(for: store)
                values[metric] = result?.sumQuantity()?.doubleValue(for: metric.healthUnit)
            } catch let error as HKError where error.code == .errorNoData {
                continue
            }
        }
        return values
    }

    func samples(for day: Date, scope: Set<Metric>) async throws -> [Reading] {
        var rows: [Reading] = []
        for metric in Metric.quantities where scope.contains(metric) {
            guard let type = metric.sampleType else { continue }
            let query = HKSampleQueryDescriptor(
                predicates: [.quantitySample(type: type, predicate: filter(day))],
                sortDescriptors: [SortDescriptor(\HKQuantitySample.startDate)]
            )
            let samples = try await query.result(for: store)
            rows += samples.map {
                Reading(metric: metric, source: $0.sourceRevision.source.name,
                        start: $0.startDate, end: $0.endDate,
                        value: $0.quantity.doubleValue(for: metric.healthUnit))
            }
        }
        return rows
    }
}

extension HealthReader {
    func workouts(for day: Date, scope: Set<Metric>) async throws -> [WorkoutSummary] {
        guard scope.contains(.workouts) else { return [] }
        let query = HKSampleQueryDescriptor(
            predicates: [.workout(filter(day))],
            sortDescriptors: [SortDescriptor(\HKWorkout.startDate)]
        )
        let items: [HKWorkout]
        do {
            items = try await query.result(for: store)
        } catch let error as HKError where error.code == .errorNoData {
            return []
        }
        return items.compactMap { item in
            guard item.endDate > item.startDate, item.duration > 0 else { return nil }
            let energy = scope.contains(.energy)
                ? item.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie()) : nil
            let distance = scope.contains(.distance)
                ? item.statistics(for: HKQuantityType(.distanceWalkingRunning))?.sumQuantity()?.doubleValue(for: .meter()) : nil
            return WorkoutSummary(activity: Self.activityName(item.workoutActivityType),
                                  source: item.sourceRevision.source.name,
                                  start: item.startDate, end: item.endDate, seconds: item.duration,
                                  kcal: energy, meters: distance)
        }
    }

    static func activityName(_ type: HKWorkoutActivityType) -> String {
        switch type {
        case .walking: return "Walking"
        case .running: return "Running"
        case .cycling: return "Cycling"
        case .swimming: return "Swimming"
        case .hiking: return "Hiking"
        case .yoga: return "Yoga"
        case .pilates: return "Pilates"
        case .rowing: return "Rowing"
        case .elliptical: return "Elliptical"
        case .traditionalStrengthTraining: return "TraditionalStrengthTraining"
        case .functionalStrengthTraining: return "FunctionalStrengthTraining"
        case .highIntensityIntervalTraining: return "HighIntensityIntervalTraining"
        case .coreTraining: return "CoreTraining"
        case .mindAndBody: return "MindAndBody"
        case .dance: return "Dance"
        case .cardioDance: return "CardioDance"
        case .cooldown: return "Cooldown"
        case .other: return "Other"
        default: return "Activity\(type.rawValue)"
        }
    }
}
