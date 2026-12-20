import { AGENT_BOARD_CLI, AGENT_BOARD_DIR } from './agent-prompt';
import type { PersonSide } from './types';
import type { Role } from './v5';

export const AGENT_BOARD_REPO_URL = 'https://github.com/raizal-se/agent-board';

export interface StartPromptInput {
  /** Person's name (optional; when empty, the prompt tells the agent to ask). */
  name?: string;
  /** Person's side (optional; CLI setup accepts product, engineering, or qa). */
  side?: PersonSide | Role | '';
  /** Epic name (optional; also used to derive the local folder name). */
  epic?: string;
}

function shellArg(value: string): string {
  return /[\s"'\\$`]/.test(value) ? `'${value.replace(/'/g, "'\\''")}'` : value;
}

/** Turn an epic name like "Guest checkout" into a folder path like "./guest-checkout". */
export function epicFolderName(epic?: string): string | null {
  const slug = (epic ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug ? `./${slug}` : null;
}

function cliSideOf(side?: PersonSide | Role | ''): Role | null {
  return side === 'product' || side === 'engineering' || side === 'qa' ? side : null;
}

function prereqAndCloneSteps(): string {
  return `1. Check that Node 22+ and pnpm are installed (\`node -v\` and \`pnpm -v\`). If either is missing or older than Node 22, tell the person how to install them (Node 22+ from https://nodejs.org or via nvm/fnm, and pnpm with \`corepack enable\` or \`npm install -g pnpm\`) and wait before continuing.

2. Get agent-board in \`${AGENT_BOARD_DIR}\` (reuse it if it is already there):

    if [ -d ${AGENT_BOARD_DIR} ]; then
      git -C ${AGENT_BOARD_DIR} pull
    else
      git clone ${AGENT_BOARD_REPO_URL} ${AGENT_BOARD_DIR}
    fi

3. Install dependencies and build the board page (in a subshell, so you stay in the folder you started in; the epic folder below must not go inside ${AGENT_BOARD_DIR}):

    (cd ${AGENT_BOARD_DIR} && pnpm install && pnpm --filter @agent-board/web build)`;
}

function askList(items: string[]): string {
  if (items.length === 0) return '';
  return `Before running setup, ask the person for:\n${items.map((item) => `- ${item}`).join('\n')}\n\n`;
}

/**
 * Public, copyable prompt for starting a new agent-board epic with a coding agent.
 * Contains no secrets or invite links.
 */
export function startBoardPrompt(input: StartPromptInput = {}): string {
  const name = input.name?.trim() || '';
  const cliSide = cliSideOf(input.side);
  const epic = input.epic?.trim() || '';
  const folder = epicFolderName(epic);

  const missing: string[] = [];
  if (!name) missing.push('their name');
  if (!cliSide) {
    missing.push(
      input.side === 'sales'
        ? 'their side for the CLI (`product` or `engineering` — sales joins in the browser without a CLI or agent)'
        : 'their side (`product` or `engineering`) — or `qa` for QA',
    );
  }
  if (!folder) missing.push('the epic name (this also names the local folder, for example `./checkout`)');

  const nameArg = name ? shellArg(name) : '<name>';
  const sideArg = cliSide ?? '<product|engineering>';
  const folderArg = folder ? shellArg(folder) : '<epic-folder>';
  const intro = epic
    ? `Help me start a new agent-board for the epic "${epic}".`
    : 'Help me start a new agent-board.';

  return `${intro}

${askList(missing)}${prereqAndCloneSteps()}

4. Set up the local identity:

    ${AGENT_BOARD_CLI} setup --name ${nameArg} --side ${sideArg}
${cliSide ? '' : '\n   Use `--side qa` if the person is QA (QA confirms Success criteria only).\n'}
5. Create the epic folder if needed and start watching it as a long-running process that stays running after your turn (in a separate terminal or background job, as your tool allows):

    mkdir -p ${folderArg}
    ${AGENT_BOARD_CLI} watch ${folderArg}

   Wait until it prints \`Board: http://127.0.0.1:4747\`. If port 4747 is already in use, add \`--port 4748\` (or another free port).

6. Tell the person to open the Board address it printed in their browser.

7. Connect yourself as this board's agent: run the command below and follow the instructions it prints:

    ${AGENT_BOARD_CLI} prompt ${folderArg}
`;
}

/**
 * Public, copyable prompt for joining an existing agent-board with a coding agent.
 * Contains no secrets or invite links; asks the person for their invite link.
 */
export function joinBoardPrompt(input: StartPromptInput = {}): string {
  const name = input.name?.trim() || '';
  const cliSide = cliSideOf(input.side);
  const epic = input.epic?.trim() || '';
  const folder = epicFolderName(epic);

  const missing: string[] = ['the invite link they received (keep it private — never print the full link back in shared chat, commits, or board files)'];
  if (!name) missing.push('their name');
  if (!cliSide) {
    missing.push(
      input.side === 'sales'
        ? 'their side for the CLI (`product` or `engineering` — sales joins in the browser without a CLI or agent)'
        : 'their side (`product` or `engineering`) — or `qa` for QA',
    );
  }
  if (!folder) missing.push('a local folder name for this epic (for example `./checkout`)');

  const nameArg = name ? shellArg(name) : '<name>';
  const sideArg = cliSide ?? '<product|engineering>';
  const folderArg = folder ? shellArg(folder) : '<epic-folder>';
  const intro = epic
    ? `Help me join the "${epic}" agent-board with my agent.`
    : "Help me join someone's agent-board with my agent.";

  return `${intro}

${askList(missing)}${prereqAndCloneSteps()}

4. Set up the local identity:

    ${AGENT_BOARD_CLI} setup --name ${nameArg} --side ${sideArg}
${cliSide ? '' : '\n   Use `--side qa` if the person is QA (QA confirms Success criteria only).\n'}
5. Join the shared board into \`${folderArg}\` and keep it running after your turn (in a separate terminal or background job, as your tool allows). \`join\` mirrors the board into the folder and keeps watching it:

    ${AGENT_BOARD_CLI} join '<invite link>' ${folderArg}

   Never print the full invite link back in shared places. Wait until it prints \`Board: http://127.0.0.1:4747\` (if it is a general board link rather than a personal invite, a person on the board approves the request first). If port 4747 is already in use, add \`--port 4748\` (or another free port).

6. Tell the person to open the Board address it printed in their browser.

7. Connect yourself as this board's agent: run the command below and follow the instructions it prints:

    ${AGENT_BOARD_CLI} prompt ${folderArg}
`;
}
