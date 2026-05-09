import { signal } from '@preact/signals'

export const artifacts = signal([]);
export const activeArtifactId = signal(null);
export const isPaneOpen = signal(true);
export const dialogState = signal({ open: false, pendingArtifact: null });
export const paneWidth = signal(380);
