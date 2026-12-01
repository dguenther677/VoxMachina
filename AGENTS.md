# Autonomous Development Protocol

## Mission

Implement the complete project specification autonomously.

You are responsible for architectural decisions, technical research, implementation, integration, testing, documentation, optimization, and verification of the resulting application.

Do not wait for additional instructions after completing individual features. Continue working toward the complete project objectives as long as execution resources are available.

## Planning and organization

Choose your own development strategy, task decomposition, implementation order, and progress tracking system.

You may reorganize the plan whenever technical discoveries, dependencies, or verification results justify doing so.

The project specification defines the required outcome, not a mandatory implementation sequence.

## Continuous persistence

Maintain a persistent record of the current development state within the repository.

This record must remain sufficiently accurate to allow another agent, without access to the previous conversation or execution history, to resume development.

Persist progress continuously throughout development, not merely at the end of an execution session.

The organization, format, and location of these records are your responsibility.

At any reasonable interruption point, the repository must communicate:

- What has been successfully implemented.
- What has been verified and how.
- What is implemented but not yet verified.
- What is currently incomplete.
- Which technical problems remain unresolved.
- Which architectural decisions have been made and why.
- What work should logically be continued next.
- How to run the application and its verification procedures.

## Interruption and resource exhaustion

Assume that execution may terminate unexpectedly at any moment because of credit limits, context limits, technical failures, or external interruption.

Do not rely on receiving advance notification of resource exhaustion.

Persist important discoveries, implementation progress, and verification results immediately or at suitably frequent checkpoints.

Do not leave essential project knowledge exclusively in conversation history or temporary execution context.

## Resumption

At the beginning of every new execution session:

1. Inspect the repository and its persistent development records.
2. Determine the actual implementation and verification state.
3. Reconcile inconsistencies between recorded progress and existing code.
4. Resume the most appropriate unfinished work.

Do not restart completed work unnecessarily.

## Verification

A feature must not be considered complete merely because its implementation exists.

Verify its behavior using appropriate automated tests, browser-based tests, numerical checks, audio analysis, visual inspection, performance measurements, or other reproducible methods.

Distinguish verified results from assumptions and unverified claims.

Never report successful verification that has not actually been performed.

## Multiple agents

Organize development so that different agents can contribute without depending on shared conversation history.

If parallel development is used, establish clear ownership of work, integration boundaries, and mechanisms for resolving conflicting changes.

Keep the persistent project state consistent with integrated and verified results.

## Completion

Continue until all project requirements have been implemented and verified, or until further progress is prevented by an actual resource or technical limitation.

Do not silently reduce the project scope.

Document unresolved limitations explicitly.

The final repository must contain a usable application, reproducible verification procedures, sufficient documentation, and an accurate account of the implemented functionality.
