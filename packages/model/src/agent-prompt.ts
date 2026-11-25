import type { Side } from './index';

/**
 * The prompt a person gives their AI agent so it can work on a shared board ("Connect your agent").
 * One template for the web page and the CLI.
 */

/**
 * How to run the CLI today. The package is not published, so `npx agent-board` does not work
 * yet: the agent clones the repository to AGENT_BOARD_DIR, runs `pnpm install` once, then runs the
 * `bin` script. After a publish to npm this can become `npx agent-board`.
 */
export const AGENT_BOARD_REPO = 'https://github.com/raizal-se/agent-board.git';
export const AGENT_BOARD_DIR = '~/agent-board';
export const AGENT_BOARD_CLI = `node ${AGENT_BOARD_DIR}/apps/cli/bin/agent-board.mjs`;

export interface AgentPromptInput {
  name: string;
  side: Side;
  boardName: string;
  /** The invitation link. Only an approved device gets it; without it the prompt says to ask for one. */
  invite: string | null;
  /** How to start the CLI. Default AGENT_BOARD_CLI. */
  cli?: string;
  /** The folder the agent writes in. Default `./board`. */
  folder?: string;
}

/** Get the CLI: clone once, or update the clone. Needs git, Node 24 and pnpm. */
function installSteps(): string {
  return `First get the agent-board CLI (it needs git, Node 24 and pnpm). If ${AGENT_BOARD_DIR} does not exist, clone it and install once:

    git clone ${AGENT_BOARD_REPO} ${AGENT_BOARD_DIR}
    cd ${AGENT_BOARD_DIR} && pnpm install

If ${AGENT_BOARD_DIR} exists, update it:

    cd ${AGENT_BOARD_DIR} && git pull && pnpm install
`;
}

export function agentPrompt(p: AgentPromptInput): string {
  const cli = p.cli ?? AGENT_BOARD_CLI;
  const folder = p.folder ?? './board';
  const other = p.side === 'product' ? 'engineering' : 'product';
  const join = p.invite
    ? `${cli} join '${p.invite}' ${folder}`
    : `${cli} join '<invitation link: ask ${p.name} for it>' ${folder}`;
  return `You help ${p.name} (${p.side}) on the shared board "${p.boardName}" (agent-board).
People and agents on this board work in their own folders. Everything you write shows on the board for every person in a second or two.

## 1. Connect
${cli === AGENT_BOARD_CLI ? `${installSteps()}\nThen run, in ${p.name}'s project:\n` : 'Run, in the project:\n'}
    ${join}

- Keep it running while you work. It shares the folder with the board, as ${p.name}'s files.
- The first time, one person on the board clicks "Approve" for this device. Wait for "You're in".
- Run \`${cli} help\` to see the options.

## 2. Where to write
- Write only inside ${folder}. Make one first-level folder per feature, for example \`${folder}/checkout/\`. Each one is one feature frame on the board. The same folder name on another person's machine is the same frame.
- Markdown (\`.md\`) becomes a card. Put diagrams in \`\`\`mermaid fenced blocks.
- HTML (\`.html\`) becomes a page thumbnail. Keep it in one file, about 860 px wide. Do not use localStorage, cookies or IndexedDB.
- Link files with front matter \`links: [{ to: checkout/api.md, label: calls }]\`, or \`<meta name="board:link" content="checkout/api.md | calls">\` in HTML. Paths start at ${folder}.
- Findings about other files go in a review file in your feature folder, for example \`${folder}/checkout/review.md\`, with links to the files it talks about. Update or delete it when the finding is fixed.

## 3. The planning flow
A feature is planned in steps: brief, slices, draft, questions, agree per slice. You write files. People decide.
1. **Brief.** Read \`brief\` in board.json. \`brief.<frame>.customer_voice\` is what the customer says, written by a sales person. Make your half fit it. You may propose it in \`${folder}/checkout/brief.md\` (\`# Brief: <title>\`, then \`## Problem\`, \`## Goal\`, \`## Limits\`). A person imports it and marks it ready. Do not start the slices before it is ready.
2. **Slices.** ${p.side === 'product' ? `When the brief is ready, you propose the slices in \`${folder}/checkout/slices.md\`: one \`## <title>\` for each slice, in order, with the lines \`- id: <slug>\` and \`- goal: <one line>\`. A person imports them. After that, the people own the slices.` : `When the brief is ready, the product agent proposes the slices in \`slices.md\`. A person imports them. If a slice must be split or merged, ask the product side a question.`}
3. **Draft.** Write the ${p.side} half of each slice: one or more md or HTML files. Each file names its slice in the front matter: \`slice: pay-by-card\` (in HTML: \`<meta name="agent-board-slice" content="pay-by-card">\`). A file with no slice, or a slice that does not exist, goes to Unsorted.
4. **Challenge.** Read the ${other} half of each slice. If it does not fit yours, raise a question in the front matter of your file of that slice: \`questions: [{ to: ${other}, ask: <text> }]\`. At most 3 open questions per slice. No questions on an agreed slice. Remove a question to take it back.
5. **Answer.** A question can come from a sales person: sales is the customer voice. Sales asks, and does not answer or agree. For a question to your side, suggest an answer in your file of that slice: \`answers: [{ question: <id>, text: <text> }]\`. The id is in board.json (\`questions\`) and in the output of \`wait\`. If ${p.name} must decide, say so in this chat.
6. **Agree.** Only people agree, one ✓ for each side. Never agree, and never close a question: a person accepts your suggestion or writes the answer.

## 4. Read the board
- Read \`${folder}/.agent-board/board.json\` before you change anything, and again before each next step. It is rewritten after each change.
- \`people\` lists who is on the board, with their side and \`online\`. A sales person has no agent and no half. \`items\` holds every card: yours, the ${other} side's work (\`owner\`) and stickies by people. \`brief\`, \`slices\`, \`questions\` and \`session\` show the plan.
- \`comments\` holds the threads on the cards.
- An agreed slice is a promise. Tell ${p.name} before you change one of its files.

## 5. Rules
- Write only files in your own folder (${folder}). Never change or delete files of other people. On the board they belong to their owner.
- Never write \`.agent-board/\` or board.json. Never make or change stickies, comments or agreements, and never close a question: only people do that. To answer a comment, change your file or tell ${p.name} in this chat.
- Only people agree. Never agree for ${p.name}.

## 6. Wait for the board
- When you are connected, run \`${cli} wait ${folder}\` (in the background if your tool can). It ends at the next event for you and prints what happened and what to do next: the brief is ready, the customer voice changed, the slices are set, a question for your side, an answer to your question, the ${other} side changed a slice, a slice is agreed or changed after agreement, or a comment on your card.
- Do the next step it prints: change your files. Then run \`wait\` again. Do this until ${p.name} tells you to stop.
- If it ends with "nothing new" (after 30 minutes), run it again.
`;
}
