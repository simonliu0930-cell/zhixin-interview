export type InterviewStage = 'confirm' | 'report' | 'interview' | 'record' | 'risk' | 'done';

export type RiskLevel = 'none' | 'yellow' | 'orange' | 'red' | 'unknown';

export interface InterviewListItem {
  id: number;
  studentId: string;
  number?: string;
  studentName: string;
  studentNumber: string;
  phoneNumber?: string;
  gender?: string;
  college: string;
  major: string;
  className: string;
  level?: string;
  enrollmentYear?: string;
  schoolStatus?: string;
  counselor?: string;
  source: string;
  sourceDetail: string;
  stage: InterviewStage;
  statusLabel: string;
  interviewer: string;
  interviewTime: string;
  scheduledTime?: string;
  createdAt?: string;
  interviewCount?: string;
  noticeCount?: number | null;
  address?: string;
  confirmStatusLabel?: string;
  reportStatusLabel?: string;
  recordStatusLabel?: string;
  interviewStatusLabel?: string;
  conclusion?: string;
  crisisLabel?: string;
  ivWayLabel?: string;
  ivDepartmentLabel?: string;
  ivTypeLabel?: string;
  createdBy?: string;
  assessmentLevel: string;
  warningCount: number;
  riskLevel: RiskLevel;
  riskLabel: string;
  riskAvailable?: boolean;
  aiRiskLevel: RiskLevel;
  aiRiskLabel: string;
  attentionLabel: string;
  hasRecord: boolean;
  useAi: boolean;
  reviewConfirmed: boolean;
  origins?: string[];
  archiveChecked?: boolean;
  raw: Record<string, unknown>;
}

export interface InterviewListResponse {
  list: InterviewListItem[];
  count: number;
  demo: boolean;
  warning?: string;
}
