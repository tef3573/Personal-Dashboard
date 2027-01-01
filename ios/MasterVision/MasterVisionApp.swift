import SwiftUI
import UniformTypeIdentifiers

@main
struct MasterVisionApp: App {
    @UIApplicationDelegateAdaptor(SyncDelegate.self) var syncDelegate
    var body: some Scene { WindowGroup { ActivityView() } }
}

struct XMLDocumentFile: FileDocument {
    static var readableContentTypes: [UTType] { [.xml] }
    let data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let bytes = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        data = bytes
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

struct ActivityView: View {
    @Environment(\.scenePhase) private var scene
    @State private var reader = HealthReader()
    @State private var day = Date()
    @State private var workouts: [WorkoutSummary] = []
    @State private var totals: [Metric: Double] = [:]
    @State private var busy = false
    @State private var access = HealthAccess()
    @State private var returning = false
    @State private var message = ""
    @State private var file: XMLDocumentFile?
    @State private var exporting = false
    private let wine = Color(red: 0.44, green: 0.10, blue: 0.22)

    var body: some View {
        ZStack {
            Color(uiColor: .systemGroupedBackground).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    VStack(alignment: .leading, spacing: 10) {
                        Label("MASTER VISION", systemImage: "heart.text.square")
                            .font(.caption.bold()).tracking(2)
                        Text("Daily movement").font(.system(.largeTitle, design: .serif))
                        Text(day.formatted(date: .complete, time: .omitted)).font(.subheadline)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(22).foregroundStyle(.white).background(wine, in: RoundedRectangle(cornerRadius: 22))

                    if reader.available {
                        CloudSyncView()
                        DatePicker("Activity date", selection: $day, in: ...Date(), displayedComponents: .date)
                            .onChange(of: day) { _, _ in
                                totals = [:]
                                if !access.scope.isEmpty { load() }
                            }
                        Text("Read from Apple Health").font(.headline)
                        Text("Choose what to show and export. Master Vision never writes to Health. Only a file you choose to save leaves this screen.")
                            .font(.footnote).foregroundStyle(.secondary)
                        choice(.steps, "Steps")
                        choice(.energy, "Active energy")
                        choice(.distance, "Walking and running distance")
                        choice(.workouts, "Workouts")
                        if access.selected.contains(.workouts) {
                            Text("Includes workouts saved in Health by Fitness and other apps. Enable energy or walking and running distance above to include those details.")
                                .font(.footnote).foregroundStyle(.secondary)
                        }
                        Button { load(connect: access.scope.isEmpty) } label: {
                            Text(access.scope.isEmpty ? "Connect Apple Health" : "Refresh activity")
                                .frame(maxWidth: .infinity).padding(.vertical, 6)
                        }.buttonStyle(.borderedProminent).disabled(access.selected.isEmpty)
                        if access.selected.isEmpty { Text("Choose at least one activity type.").font(.footnote) }
                        if !access.scope.isEmpty {
                            if access.scope.contains(.steps) { card(.steps, "Steps", "figure.walk") }
                            if access.scope.contains(.energy) { card(.energy, "Active energy", "flame") }
                            if access.scope.contains(.distance) { card(.distance, "Walking and running", "figure.walk.motion") }
                            if access.scope.contains(.workouts) {
                                Text("Workouts").font(.headline)
                                if workouts.isEmpty && !busy { Text("No readable workouts for this day.").font(.footnote) }
                                ForEach(workouts.indices, id: \.self) { i in
                                    workoutCard(workouts[i])
                                }
                            }
                            Text("A dash means no readable samples for this date.").font(.footnote)
                            Button("Clear activity preview") {
                                access.reset()
                                clearReadings()
                            }
                        }
                        DisclosureGroup("Manage Health permissions") {
                            Text("In Health, tap your profile picture, then Apps under Privacy. Select Master Vision to change access. Clearing this preview leaves automatic sync running. Stop it separately under Automatic Apple Health sync.")
                                .font(.footnote).padding(.top, 6)
                        }
                        if busy { ProgressView() }
                        if !message.isEmpty { Text(message).font(.callout) }
                        if !totals.isEmpty || !workouts.isEmpty {
                            Divider()
                            Text("Transfer to your dashboard").font(.headline)
                            Text("The XML contains selected readings and workout summaries, times and source names. Save to On My iPhone for local storage. Import it from Habits & Wellness on your dashboard.")
                                .font(.footnote).foregroundStyle(.secondary)
                            Button("Save this day as XML", systemImage: "square.and.arrow.up") {
                                save()
                            }.buttonStyle(.bordered)
                        }
                    } else {
                        Text("Apple Health is unavailable on this device.")
                    }
                }
                .disabled(busy).padding(20)
            }
            if scene != .active { Color(uiColor: .systemBackground).ignoresSafeArea() }
        }
        .tint(Color(uiColor: UIColor { $0.userInterfaceStyle == .dark ? .systemPink : UIColor(red: 0.44, green: 0.1, blue: 0.22, alpha: 1) }))
        .onChange(of: scene) { _, phase in
            if phase == .background {
                returning = true
                access.invalidatePendingWork()
                busy = false
                clearReadings()
            } else if phase == .active && returning {
                returning = false
                if !access.scope.isEmpty && reader.available { load() }
            }
        }
        .onChange(of: exporting) { _, shown in
            if !shown { file = nil }
        }
        .fileExporter(isPresented: $exporting, document: file, contentType: .xml, defaultFilename: "export") { result in
            file = nil
            switch result {
            case .success: message = "XML saved. Nothing was sent to your dashboard."
            case .failure: message = "Could not save the XML. Try another location."
            }
        }
    }

    private func workoutCard(_ workout: WorkoutSummary) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(workout.activity.replacingOccurrences(of: "([a-z])([A-Z])", with: "$1 $2", options: .regularExpression))
                .font(.headline)
            Text("\(workout.start.formatted(date: .omitted, time: .shortened)) · \(Duration.seconds(workout.seconds).formatted(.time(pattern: .minuteSecond))) min:sec")
            if let energy = workout.kcal { Text("\(energy.formatted(.number.precision(.fractionLength(0...1)))) kcal") }
            if let meters = workout.meters { Text("\(meters.formatted(.number.precision(.fractionLength(0...1)))) m") }
            Text(workout.source).font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding().background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
        .accessibilityElement(children: .combine)
    }

    private func card(_ metric: Metric, _ title: String, _ symbol: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(title, systemImage: symbol).font(.subheadline).foregroundStyle(.secondary)
            Text(totals[metric].map { $0.formatted(.number.precision(.fractionLength(0...1))) + (metric == .steps ? "" : " " + metric.unit) } ?? "—")
                .font(.title.bold()).monospacedDigit()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding().background(Color(uiColor: .secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
        .accessibilityElement(children: .combine)
    }

    private func clearReadings() {
        totals = [:]
        workouts = []
        message = ""
        exporting = false
        file = nil
    }

    private func choice(_ metric: Metric, _ title: String) -> some View {
        Toggle(title, isOn: Binding(
            get: { access.selected.contains(metric) },
            set: { enabled in
                access.select(metric, enabled: enabled)
                clearReadings()
            }
        ))
    }

    private func load(connect: Bool = false) {
        guard !busy, reader.available else { return }
        let ticket = access.revision
        let selected = access.selected
        busy = true
        clearReadings()
        Task { @MainActor in
            defer { if ticket == access.revision { busy = false } }
            do {
                if connect {
                    try await reader.authorize(selected)
                    access.complete(selected, revision: ticket)
                }
                guard ticket == access.revision, !access.scope.isEmpty else { return }
                let values = try await reader.totals(for: day, scope: access.scope)
                guard ticket == access.revision else { return }
                let sessions = try await reader.workouts(for: day, scope: access.scope)
                guard ticket == access.revision else { return }
                totals = values
                workouts = sessions
                if values.isEmpty && sessions.isEmpty { message = "No readable samples. Try another date or review Health permissions." }
            } catch {
                guard ticket == access.revision else { return }
                message = access.scope.isEmpty
                    ? "Could not finish the Health request. Unlock your iPhone and try connecting again."
                    : "Could not refresh activity. Unlock your iPhone and check Health access."
            }
        }
    }

    private func save() {
        guard !busy, !access.scope.isEmpty, reader.available else { return }
        let ticket = access.revision
        busy = true
        message = ""
        Task { @MainActor in
            defer { if ticket == access.revision { busy = false } }
            do {
                let rows = try await reader.samples(for: day, scope: access.scope)
                guard ticket == access.revision else { return }
                let sessions = try await reader.workouts(for: day, scope: access.scope)
                guard ticket == access.revision else { return }
                guard !rows.isEmpty || !sessions.isEmpty else { message = "No readable samples to export."; return }
                file = XMLDocumentFile(data: HealthExport.xml(rows, workouts: sessions))
                exporting = true
            } catch {
                guard ticket == access.revision else { return }
                message = "Could not prepare the export. Unlock your iPhone and try again."
            }
        }
    }
}
