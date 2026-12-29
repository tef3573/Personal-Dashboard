import Foundation

// A completed request only permits an attempt to read. HealthKit keeps read decisions private.
struct HealthAccess {
    enum RequestStatus { case needed, unnecessary, unknown }
    enum Issue: Error { case unavailable, emptySelection }

    private(set) var selected = Set(Metric.quantities)
    private(set) var scope: Set<Metric> = []
    private(set) var revision = 0

    mutating func select(_ metric: Metric, enabled: Bool) {
        if enabled { selected.insert(metric) } else { selected.remove(metric) }
        reset()
    }

    mutating func reset() {
        revision += 1
        scope = []
    }

    mutating func invalidatePendingWork() { revision += 1 }

    mutating func complete(_ metrics: Set<Metric>, revision ticket: Int) {
        guard revision == ticket, metrics == selected else { return }
        scope = metrics
    }

    static func prepare(_ metrics: Set<Metric>, available: Bool,
                        status: () async throws -> RequestStatus,
                        request: () async throws -> Void) async throws {
        guard available else { throw Issue.unavailable }
        guard !metrics.isEmpty else { throw Issue.emptySelection }
        if try await status() != .unnecessary {
            try await request()
        }
    }
}
