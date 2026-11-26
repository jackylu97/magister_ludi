import { BaseSequencer, type WorkspaceSpec } from 'vitest/node';

/** Start the two expensive audits early so shorter files can fill the remaining time. */
export class LongGameFirst extends BaseSequencer {
  async sort(files: WorkspaceSpec[]): Promise<WorkspaceSpec[]> {
    const ordered = await super.sort(files);
    const isExpensiveAudit = (file: WorkspaceSpec): number =>
      /\/(aiCardStamp|aiDigest)\.slow\.test\.ts$/.test(file.moduleId) ? 1 : 0;
    return ordered.sort((left, right) => isExpensiveAudit(right) - isExpensiveAudit(left));
  }
}
