import SwiftUI
import HealthKit
import Supabase

private struct Field {
    let type: HKSampleType
    let label: String
    let unit: HKUnit
    let symbol: String
    init(session: HKSampleType, label: String) {
        self.type = session
        self.label = label
        unit = .count()
        symbol = ""
    }
    init(_ id: HKQuantityTypeIdentifier, _ label: String, _ unit: HKUnit, _ symbol: String) {
        self.type = HKQuantityType(id)
        self.label = label
        self.unit = unit
        self.symbol = symbol
    }
}

private let fields = [
    Field(session: HKCategoryType(.sleepAnalysis), label: "sleep"),
    Field(session: HKObjectType.workoutType(), label: "workout"),
    Field(.heartRateVariabilitySDNN,"hrv_sdnn",.secondUnit(with: .milli),"ms"),
    Field(.restingHeartRate,"resting_heart_rate",HKUnit.count().unitDivided(by: .minute()),"beats/min"),
    Field(.respiratoryRate,"respiratory_rate",HKUnit.count().unitDivided(by: .minute()),"breaths/min"),
    Field(.bodyMass,"body_mass",.gramUnit(with: .kilo),"kg"),
    Field(.leanBodyMass,"lean_body_mass",.gramUnit(with: .kilo),"kg"),
    Field(.bodyFatPercentage,"body_fat",.percent(),"%"),
    Field(.bodyMassIndex,"bmi",.count(),"count"),
    Field(.dietaryEnergyConsumed,"dietary_energy",.kilocalorie(),"kcal"),
    Field(.dietaryProtein,"dietary_protein",.gram(),"g"),
    Field(.dietaryCarbohydrates,"dietary_carbohydrates",.gram(),"g"),
    Field(.dietaryFatTotal,"dietary_fat_total",.gram(),"g"),
    Field(.dietaryFatSaturated,"dietary_fat_saturated",.gram(),"g"),
    Field(.dietaryFatMonounsaturated,"dietary_fat_monounsaturated",.gram(),"g"),
    Field(.dietaryFatPolyunsaturated,"dietary_fat_polyunsaturated",.gram(),"g"),
    Field(.dietaryCholesterol,"dietary_cholesterol",.gramUnit(with: .milli),"mg"),
    Field(.dietaryPotassium,"dietary_potassium",.gramUnit(with: .milli),"mg"),
    Field(.dietaryCalcium,"dietary_calcium",.gramUnit(with: .milli),"mg"),
    Field(.dietaryVitaminC,"dietary_vitamin_c",.gramUnit(with: .milli),"mg"),
    Field(.dietaryIron,"dietary_iron",.gramUnit(with: .milli),"mg"),
    Field(.dietaryFiber,"dietary_fiber",.gram(),"g"),
    Field(.dietarySugar,"dietary_sugar",.gram(),"g"),
    Field(.dietarySodium,"dietary_sodium",.gramUnit(with: .milli),"mg"),
    Field(.dietaryWater,"water",.literUnit(with: .milli),"mL"),
    Field(.stepCount,"steps",.count(),"count"),
    Field(.activeEnergyBurned,"active_energy",.kilocalorie(),"kcal"),
    Field(.distanceWalkingRunning,"walking_running_distance",.meter(),"m")
]

private struct Sample: Encodable {
    let id: UUID
    let producer, name, label: String
    let kind: String
    let amount: Double?
    let unit: String?
    let started, ended: String
    let duration_seconds, energy_kcal, distance_m: Double?
    let minutes: Int
}

private struct Page: Encodable {
    let owner_id: UUID
    let samples: [Sample]
    let removed: [UUID]
}

final class SyncDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        CloudSync.shared.restore()
        return true
    }
}

@MainActor
final class CloudSync: ObservableObject {
    static let shared = CloudSync()
    private let store = HKHealthStore()
    private let prefs = UserDefaults.standard
    private let db: SupabaseClient?
    private var observers: [HKObserverQuery] = []
    private var generation = 0
    private var running = Set<String>()
    private var pending: [String:[() -> Void]] = [:]
    private var failures = Set<String>()
    @Published private(set) var enabled = false
    @Published private(set) var busy = false
    @Published private(set) var status = ""
    @Published private(set) var backgroundIssue = false
    var configured: Bool { db != nil }
    private var owner: UUID? { prefs.string(forKey:"hk.owner.sessions.v2").flatMap(UUID.init(uuidString:)) }

    private init() {
        let key = Bundle.main.object(forInfoDictionaryKey: "MasterVisionPublishableKey") as? String ?? ""
        db = key.hasPrefix("sb_publishable_") ? SupabaseClient(
            supabaseURL: URL(string:"https://vgfqkphxmvivqnujvhpz.supabase.co")!, supabaseKey:key
        ) : nil
        if db == nil { status = "Setup required. Configure the Supabase publishable key in Xcode." }
    }

    func connect(email: String, password: String) async {
        guard let db, !busy, !enabled, HKHealthStore.isHealthDataAvailable() else { return }
        busy = true
        defer { busy = false }
        do {
            let session = try await db.auth.signIn(email:email,password:password)
            try await store.requestAuthorization(toShare: [], read:Set<HKObjectType>(fields.map { $0.type }))
            let id = session.user.id
            let start = "hk.start." + id.uuidString
            if prefs.object(forKey:start) == nil {
                prefs.set(Date().addingTimeInterval(-7*86400), forKey:start)
            }
            prefs.set(id.uuidString, forKey:"hk.owner.sessions.v2")
            restore()
        } catch {
            status = "Check sign-in, connection and Apple Health permissions."
        }
    }

    func restore() {
        guard db != nil, owner != nil, !enabled, HKHealthStore.isHealthDataAvailable() else { return }
        enabled = true
        let ticket = generation
        for field in fields {
            let observer = HKObserverQuery(sampleType:field.type,predicate:nil) { [weak self] _, done, error in
                Task { @MainActor in
                    guard let self, self.enabled, ticket == self.generation else { done(); return }
                    if error != nil { self.backgroundIssue = true; done(); return }
                    self.enqueue(field, done)
                }
            }
            observers.append(observer)
            store.execute(observer)
            store.enableBackgroundDelivery(for:field.type,frequency:.hourly) { ok,_ in
                Task { @MainActor in
                    if !ok && ticket == self.generation { self.backgroundIssue = true }
                }
            }
        }
        refresh()
    }

    func refresh() {
        guard enabled else { return }
        for field in fields { enqueue(field, {}) }
    }

    // Coalesce notifications per type and finish callbacks only after attempting delivery.
    private func enqueue(_ field: Field, _ done: @escaping () -> Void) {
        let key = field.label
        pending[key,default:[]].append(done)
        guard running.insert(key).inserted else { return }
        let ticket = generation
        status = "Checking Apple Health…"
        Task {
            while ticket == generation, let callbacks = pending.removeValue(forKey:key) {
                do {
                    try await upload(field, ticket)
                    if ticket == generation { failures.remove(key) }
                } catch {
                    if ticket == generation { failures.insert(key) }
                }
                callbacks.forEach { $0() }
            }
            guard ticket == generation else { return }
            running.remove(key)
            if running.isEmpty {
                status = failures.isEmpty ? "Checked at " + Date().formatted(date:.omitted,time:.shortened)
                    : "Some readings are pending. Unlock your phone and retry, or check sign-in and database setup."
            }
        }
    }

    private func upload(_ field: Field, _ ticket: Int) async throws {
        guard let db, let id = owner, db.auth.currentSession?.user.id == id,
              let start = prefs.object(forKey:"hk.start."+id.uuidString) as? Date else { throw CancellationError() }
        let key = "hk.cursor."+id.uuidString+"."+field.label
        var anchor: HKQueryAnchor?
        if let data = prefs.data(forKey:key) {
            anchor = try? NSKeyedUnarchiver.unarchivedObject(ofClass:HKQueryAnchor.self,from:data)
        }
        let filter = HKQuery.predicateForSamples(withStart:start,end:nil,options:.strictStartDate)
        let format = ISO8601DateFormatter()
        format.formatOptions = [.withInternetDateTime,.withFractionalSeconds]
        while ticket == generation {
            let page = try await changes(field.type, filter: filter, anchor: anchor)
            let rows = page.samples.compactMap { sample in
                encode(sample, field: field, format: format)
            }
            let removed = page.removed
            guard ticket == generation else { return }
            if !rows.isEmpty || !removed.isEmpty {
                try await db.rpc("sync_healthkit",params:Page(owner_id:id,samples:rows,removed:removed)).execute()
            }
            guard ticket == generation else { return }
            anchor = page.newAnchor
            prefs.set(try NSKeyedArchiver.archivedData(withRootObject:page.newAnchor,requiringSecureCoding:true),forKey:key)
            if page.samples.count + removed.count < 200 { break }
        }
    }

    private struct Changes {
        let samples: [HKSample]
        let removed: [UUID]
        let newAnchor: HKQueryAnchor
    }

    private func changes(_ type: HKSampleType, filter: NSPredicate, anchor: HKQueryAnchor?) async throws -> Changes {
        try await withCheckedThrowingContinuation { continuation in
            let query = HKAnchoredObjectQuery(type: type, predicate: filter, anchor: anchor, limit: 200) {
                _, samples, deleted, next, error in
                if let error { continuation.resume(throwing: error); return }
                guard let next else { continuation.resume(throwing: CancellationError()); return }
                continuation.resume(returning: Changes(samples: samples ?? [],
                    removed: (deleted ?? []).map { $0.uuid }, newAnchor: next))
            }
            store.execute(query)
        }
    }

    private func encode(_ sample: HKSample, field: Field, format: ISO8601DateFormatter) -> Sample? {
        let source = sample.sourceRevision.source
        let zone = (sample.metadata?[HKMetadataKeyTimeZone] as? String).flatMap(TimeZone.init(identifier:)) ?? .current
        var label = field.label
        var kind = "quantity"
        var amount, seconds, energy, distance: Double?
        if let quantity = sample as? HKQuantitySample {
            amount = quantity.quantity.doubleValue(for: field.unit) * (field.symbol == "%" ? 100 : 1)
        } else if let sleep = sample as? HKCategorySample, sleep.endDate > sleep.startDate {
            kind = "sleep"
            switch HKCategoryValueSleepAnalysis(rawValue: sleep.value) {
            case .inBed: label = "in_bed"
            case .awake: label = "awake"
            case .asleepCore: label = "asleep_core"
            case .asleepDeep: label = "asleep_deep"
            case .asleepREM: label = "asleep_rem"
            case .asleepUnspecified: label = "asleep_unspecified"
            default: label = "unknown"
            }
        } else if let workout = sample as? HKWorkout, workout.endDate > workout.startDate {
            kind = "workout"
            label = HealthReader.activityName(workout.workoutActivityType)
            seconds = workout.duration > 0 ? workout.duration : nil
            energy = workout.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?.doubleValue(for: .kilocalorie())
            distance = workout.totalDistance?.doubleValue(for: .meter())
        } else { return nil }
        return Sample(id: sample.uuid, producer: source.bundleIdentifier, name: source.name,
                      label: label, kind: kind, amount: amount, unit: amount == nil ? nil : field.symbol,
                      started: format.string(from: sample.startDate), ended: format.string(from: sample.endDate),
                      duration_seconds: seconds, energy_kcal: energy, distance_m: distance,
                      minutes: zone.secondsFromGMT(for: sample.startDate)/60)
    }

    func disconnect() async {
        busy = true
        generation += 1
        enabled = false
        prefs.removeObject(forKey:"hk.owner.sessions.v2")
        observers.forEach { store.stop($0) }
        observers.removeAll()
        pending.values.flatMap { $0 }.forEach { $0() }
        pending.removeAll()
        running.removeAll()
        failures.removeAll()
        backgroundIssue = false
        try? await store.disableAllBackgroundDelivery()
        try? await db?.auth.signOut(scope:.local)
        status = "Sync stopped. Existing cloud records remain."
        busy = false
    }
}

struct CloudSyncView: View {
    @ObservedObject private var sync = CloudSync.shared
    @Environment(\.scenePhase) private var phase
    @State private var email = ""
    @State private var password = ""
    @State private var consent = false

    var body: some View {
        DisclosureGroup("Automatic Apple Health sync") {
            VStack(alignment:.leading,spacing:12) {
                Text("Separate from the activity preview below. Send readable sleep stages, HRV, resting heart rate, respiratory rate, workout summaries, nutrition, weight, body composition, steps, active energy and walking distance with source names, IDs and times to your Master Vision Supabase account. Starts seven days back and continues in the background. Apple Health controls which types you share.")
                if sync.enabled {
                    Button("Check now") { sync.refresh() }
                    Button("Stop cloud sync and sign out") { Task { await sync.disconnect() } }
                } else if sync.configured {
                    TextField("Dashboard email",text:$email).textInputAutocapitalization(.never).keyboardType(.emailAddress)
                    SecureField("Dashboard password",text:$password)
                    Toggle("Allow ongoing uploads to my account",isOn:$consent)
                    Button("Sign in and enable sync") {
                        let secret = password
                        password = ""
                        consent = false
                        Task { await sync.connect(email:email,password:secret) }
                    }.disabled(!consent || password.isEmpty || email.isEmpty)
                }
                Text(sync.status)
                if sync.backgroundIssue { Text("Background updates may be delayed. Open the app to catch up.") }
            }.font(.callout).padding(.vertical).disabled(sync.busy)
        }.onChange(of:phase) { _, next in if next == .active { sync.refresh() } }
    }
}
