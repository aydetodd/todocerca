export type CommunicationPurpose = 'attendance' | 'break' | 'shift_report' | 'security' | 'invitation' | 'welcome' | 'password_recovery' | 'executive_report' | 'legal';
export function communicationChannel(purpose: CommunicationPurpose): 'internal' | 'email' {
  return ['welcome', 'password_recovery', 'executive_report', 'legal'].includes(purpose) ? 'email' : 'internal';
}