import Foundation

let start = Date(timeIntervalSince1970: 1_800_000_000)
var rows = Metric.quantities.map {
    Reading(metric: $0, source: "Watch & \"Test\" <Demo>", start: start,
            end: start.addingTimeInterval(120), value: 42)
}
rows.append(Reading(metric: .steps, source: "invalid", start: start, end: start, value: .nan))
let workout = WorkoutSummary(activity: "Running", source: "Watch & Co", start: start,
                             end: start.addingTimeInterval(1800), seconds: 1650, kcal: 180, meters: 3100)
let bytes = HealthExport.xml(rows, workouts: [workout], zone: TimeZone(secondsFromGMT: -18000)!)
let xml = String(decoding: bytes, as: UTF8.self)
precondition(xml.contains(" -0500"))
precondition(xml.contains("Watch &amp; &quot;Test&quot; &lt;Demo&gt;"))
precondition(!xml.contains("invalid"))
FileHandle.standardOutput.write(bytes)
