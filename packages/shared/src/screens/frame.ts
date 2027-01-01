import type { ReactNode } from 'react';

// The frame of a page. The partner portal and the mobile app each have their own, with their own menu.
export interface ScreenProps { title: string; sub?: string; back?: string | true; action?: ReactNode; children: ReactNode; footer?: ReactNode }
export type ScreenFrame = (p: ScreenProps) => JSX.Element;
