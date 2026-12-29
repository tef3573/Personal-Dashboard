import Foundation

@main struct AuthorizationChecks {
    enum Failure: Error { case interrupted }

    static func main() async throws {
        var session = HealthAccess()
        precondition(session.scope.isEmpty)
        session.select(.energy, enabled: false)
        session.select(.distance, enabled: false)
        precondition(session.selected == [.steps])
        var prompts = 0
        for status in [HealthAccess.RequestStatus.needed, .unnecessary, .unknown] {
            try await HealthAccess.prepare(session.selected, available: true,
                status: { status }, request: { prompts += 1 })
            if status == .unnecessary { precondition(prompts == 1) }
        }
        precondition(prompts == 2)
        for (available, chosen) in [(false, session.selected), (true, Set<Metric>())] {
            do {
                try await HealthAccess.prepare(chosen, available: available,
                    status: { fatalError("unexpected status check") }, request: { fatalError("unexpected prompt") })
                fatalError("missing guard")
            } catch HealthAccess.Issue.unavailable { precondition(!available) }
            catch HealthAccess.Issue.emptySelection { precondition(chosen.isEmpty) }
        }
        for failEarly in [true, false] {
            do {
                try await HealthAccess.prepare(session.selected, available: true,
                    status: { if failEarly { throw Failure.interrupted }; return .needed },
                    request: { throw Failure.interrupted })
                fatalError("failure lost")
            } catch Failure.interrupted { precondition(session.scope.isEmpty) }
        }
        let old = session.revision
        session.invalidatePendingWork()
        session.complete([.steps], revision: old)
        precondition(session.scope.isEmpty)
        session.complete([.steps], revision: session.revision)
        precondition(session.scope == [.steps])
        session.select(.energy, enabled: true)
        precondition(session.scope.isEmpty)
        session.complete([.steps], revision: session.revision)
        precondition(session.scope.isEmpty)
        session.complete([.steps, .energy], revision: session.revision)
        precondition(session.scope == [.steps, .energy])
        session.reset()
        precondition(session.scope.isEmpty)
        print("Authorization policy and session checks passed")
    }
}
