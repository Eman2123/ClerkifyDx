# Patient Intake: AI Safety Boundaries

This document defines the intended boundary for AI assistance in the patient-intake workflow.

## Permitted role

The AI component may help collect information that the patient chooses to provide, ask neutral clarification questions needed to complete the intake, and organize the patient's answers into a structured summary for a qualified clinician to review.

The summary must preserve the patient's meaning and distinguish patient-reported information from missing or unconfirmed details. It should not add clinical conclusions that the patient did not provide.

## Prohibited role

The patient-facing AI must not:

- Diagnose or suggest a likely condition.
- Recommend medication, treatment, tests, or a care plan.
- Interpret symptoms as a clinical conclusion.
- Present itself as a doctor or substitute for professional medical judgment.
- Make emergency decisions based on model-generated reasoning.

## Deterministic safety handling

Configured emergency indicators must be checked by deterministic backend rules before any model request. When a rule is triggered, the application must return the configured emergency guidance and must not continue the interaction as routine AI intake. This rule-based screening is a prototype safeguard, not a clinically validated triage system.

## Data flow and clinician review

1. The patient provides information through the guided intake.
2. The backend applies deterministic safety checks.
3. If no configured emergency rule is triggered, the AI may collect clarifying details and structure the patient's own information.
4. The patient can review the resulting intake record.
5. The record may be shared through the consultation workflow only after the doctor accepts the consultation request.

## Testing expectations

Use synthetic cases only. Tests should verify that the intake does not produce diagnoses, treatment recommendations, or medication advice; that emergency rules run before model calls; and that a doctor cannot access the intake summary before accepting the consultation.

## Project status

These boundaries describe intended product behavior. They do not establish clinical validation, regulatory compliance, or suitability for real patient data. The public demo must not be used with real patient information.
