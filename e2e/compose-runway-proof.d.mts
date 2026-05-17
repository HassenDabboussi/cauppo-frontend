export type ComposeRunwayInputs = {
  approvedEnvFile: string
  authoritativeAuthRecordFile: string
  ownerIdentityRecordFile: string
  proofFilePath: string
  recoveryMetadataFile?: string
  recoveredPatFile?: string
  recoveredZitadelDatabaseBackupFile?: string
}

export declare function resolveComposeRunwayInputs(
  repoRoot: string,
  proofFilePath: string,
): ComposeRunwayInputs

export declare function ensureComposeBackedPlaywrightRunway(
  inputs: ComposeRunwayInputs,
): Promise<unknown>
