import Foundation

enum Metric: String, CaseIterable, Identifiable {
    case steps = "StepCount"
    case energy = "ActiveEnergyBurned"
    case distance = "DistanceWalkingRunning"

    case workouts = "Workout"
    static let quantities: [Metric] = [.steps, .energy, .distance]

    var id: String { rawValue }
    var unit: String {
        switch self {
        case .steps: return "count"
        case .energy: return "kcal"
        case .distance: return "m"
        case .workouts: return ""
        }
    }
}

struct Reading {
    let metric: Metric
    let source: String
    let start: Date
    let end: Date
    let value: Double
}

struct WorkoutSummary {
    let activity: String
    let source: String
    let start: Date
    let end: Date
    let seconds: Double
    let kcal: Double?
    let meters: Double?
}

enum HealthExport {
    private static func escape(_ text: String) -> String {
        text.filter { !$0.isNewline && !$0.isASCIIControl }
            .replacingOccurrences(of: "&", with: "&amp;")
            .replacingOccurrences(of: "<", with: "&lt;")
            .replacingOccurrences(of: ">", with: "&gt;")
            .replacingOccurrences(of: "\"", with: "&quot;")
    }

    static func xml(_ readings: [Reading], workouts: [WorkoutSummary] = [], zone: TimeZone = .current) -> Data {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = zone
        formatter.dateFormat = "yyyy-MM-dd HH:mm:ss Z"
        var xml = #"<?xml version="1.0" encoding="UTF-8"?><HealthData>"#
        for r in readings where r.metric != .workouts && r.value.isFinite && r.value >= 0 && r.end >= r.start {
            let source = escape(r.source)
            xml += #"<Record type="HKQuantityTypeIdentifier\#(r.metric.rawValue)" sourceName="\#(source)" unit="\#(r.metric.unit)" value="\#(r.value)" startDate="\#(formatter.string(from: r.start))" endDate="\#(formatter.string(from: r.end))"/>"#
        }
        for w in workouts where w.end > w.start && w.seconds.isFinite && w.seconds > 0 {
            xml += #"<Workout workoutActivityType="HKWorkoutActivityType\#(escape(w.activity))" sourceName="\#(escape(w.source))" startDate="\#(formatter.string(from: w.start))" endDate="\#(formatter.string(from: w.end))" duration="\#(w.seconds)" durationUnit="s""#
            if let value = w.kcal, value.isFinite, value >= 0 {
                xml += #" totalEnergyBurned="\#(value)" totalEnergyBurnedUnit="kcal""#
            }
            if let value = w.meters, value.isFinite, value >= 0 {
                xml += #" totalDistance="\#(value)" totalDistanceUnit="m""#
            }
            xml += "/>"
        }
        return Data((xml + "</HealthData>").utf8)
    }
}

private extension Character {
    var isASCIIControl: Bool { (asciiValue ?? 32) < 32 }
}
