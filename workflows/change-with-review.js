export const meta = {
  name: 'change-with-review',
  description: 'Internal dashboard change: need -> concept -> implementation -> review, with a correction loop',
  whenToUse: 'Any request to change a dashboard or internal report (layout, new chart, new KPI, new screen). Pass the request as args (string).',
  phases: [
    { title: 'Need', detail: 'what does the person actually need' },
    { title: 'Concept', detail: 'what to build and why' },
    { title: 'Build', detail: 'write the code' },
    { title: 'Review', detail: 'review and correct until approved' },
  ],
}

// The point of this workflow is the loop at the bottom: the implementation does
// not come back to the human until a reviewer that did not write it has signed
// off, or two correction rounds have failed. Swap the agentType names for your
// own; only `reviewer` is required.
const NEED = 'business-need-analyst'
const CONCEPT = 'business-need-analyst'   // replace with your own concept/design agent
const DEV = 'general-purpose'             // replace with your own implementer
const REVIEWER = 'number-reviewer'        // or access-reviewer, or your own

const request = typeof args === 'string' && args.trim() ? args.trim() : null
if (!request) {
  return { error: 'No request received. Invoke with args = the change you want.' }
}

phase('Need')
log('Working out the need behind the request...')
const need = await agent(
  `User request: "${request}"\n\nAnalyze the real business need behind it, following your instructions.`,
  { agentType: NEED, label: 'need', phase: 'Need' }
)

phase('Concept')
log('Designing the concept...')
const concept = await agent(
  `Original request: "${request}"\n\nNeed analysis:\n\n${need}\n\nPropose the interface concept and a specification for the implementer.`,
  { agentType: CONCEPT, label: 'concept', phase: 'Concept' }
)

phase('Build')
log('Implementing...')
let build = await agent(
  `Original request: "${request}"\n\nBusiness need:\n${need}\n\nSpecification:\n${concept}\n\nImplement the change, working directly in the repository files. Report what you changed.`,
  { agentType: DEV, label: 'dev', phase: 'Build' }
)

// Structured verdict, so the loop condition is data and not a string the model
// has to be trusted to phrase consistently.
const VERDICT = {
  type: 'object',
  properties: {
    approved: { type: 'boolean', description: 'true when there are no CRITICAL or IMPORTANT findings' },
    report: { type: 'string', description: 'full review, numbered findings' },
  },
  required: ['approved', 'report'],
}

phase('Review')
let review = null
let rounds = 0
const MAX_CORRECTIONS = 2
while (true) {
  log(`Reviewing (round ${rounds + 1})...`)
  review = await agent(
    `Original request: "${request}"\n\nNeed:\n${need}\n\nSpecification:\n${concept}\n\nImplementer's report:\n${build}\n\nReview the change (use git diff to see what moved), following your instructions. Set approved=false if there is any CRITICAL or IMPORTANT finding.`,
    { agentType: REVIEWER, label: `review-${rounds + 1}`, phase: 'Review', schema: VERDICT }
  )
  if (!review || review.approved || rounds >= MAX_CORRECTIONS) break
  rounds++
  log(`Reviewer asked for changes — correcting (${rounds}/${MAX_CORRECTIONS})...`)
  build = await agent(
    `You implemented a change and the reviewer found problems.\n\nYour previous report:\n${build}\n\nReviewer's report:\n${review.report}\n\nFix EVERY CRITICAL and IMPORTANT finding in the repository files, then report what you fixed.`,
    { agentType: DEV, label: `correction-${rounds}`, phase: 'Review' }
  )
}

// An unapproved result still returns — it is handed back with the open findings
// rather than silently retried, because two failed rounds means the spec is
// wrong, not the code.
return {
  request,
  need,
  concept,
  build,
  review: review ? review.report : 'review unavailable',
  approved: review ? review.approved : false,
  correction_rounds: rounds,
}
