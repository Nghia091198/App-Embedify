import { getSupabaseAdmin } from './client.js';

const TABLE = 'ops_commands';

export async function findOpsCommandResult(commandId: string): Promise<Record<string, unknown> | null> {
  const { data, error } = await getSupabaseAdmin().from(TABLE).select('result').eq('command_id', commandId).maybeSingle();
  if (error) throw error;
  return data ? ((data.result ?? {}) as Record<string, unknown>) : null;
}

export interface SaveOpsCommandInput {
  commandId: string;
  type: string;
  orgId: string;
  result: Record<string, unknown>;
}

export async function saveOpsCommand(input: SaveOpsCommandInput): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from(TABLE)
    .upsert({ command_id: input.commandId, type: input.type, org_id: input.orgId, result: input.result }, { onConflict: 'command_id' });
  if (error) throw error;
}
