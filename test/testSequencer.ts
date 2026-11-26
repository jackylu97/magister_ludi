import { BaseSequencer, type WorkspaceSpec } from 'vitest/node';

/** Start the two full bot games early so short files can fill the remaining time. */
export class LongGameFirst extends BaseSequencer {
  async sort(files: WorkspaceSpec[]): Promise<WorkspaceSpec[]> {
    const ordered = await super.sort(files);
    const isFullGame = (file: WorkspaceSpec): number =>
      /\/(aiCardStamp|aiDigest)\.slow\.test\.ts$/.test(file.moduleId) ? 1 : 0;
    return ordered.sort((left, right) => isFullGame(right) - isFullGame(left));
  }
}
