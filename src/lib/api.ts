import { load, project, rows } from '../sandbox/store';
import type { InterviewListResponse } from '../types/interview';
export async function fetchInterviews(): Promise<InterviewListResponse> {
  const masked = load('masked', false);
  const list = rows().map((r) => project(r, masked));
  return { list, count: list.length, demo: true };
}
