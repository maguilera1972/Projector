/** Palette PROJECTOR — extraite du logo */
export const brand = {
  navy: "#1e293b",
  navyDark: "#0f172a",
  navyLight: "#334155",
  cyan: "#7dd3fc",
  indigo: "#818cf8",
  purple: "#a855f7",
  gradient: "linear-gradient(135deg, #7dd3fc 0%, #818cf8 50%, #a855f7 100%)",
  gradientText: "linear-gradient(90deg, #7dd3fc, #818cf8, #a855f7)",
} as const;

export type HermesApproach = "classic" | "agile";

export type VcsProvider = "gitlab" | "github";

export type VcsVisibility = "private" | "public";

export type VcsRepoStatus = "a_confirmer" | "cree" | "lie" | "erreur";

export type DeclarationStatus = "brouillon" | "soumis" | "valide";

/** Emplacement Git déclaré pour un projet de développement logiciel. */
export interface ProjectVcsLocation {
  provider: VcsProvider;
  /** URL HTTPS de l'instance (domaine, jamais une adresse IP). */
  instanceUrl: string;
  /** Groupe / sous-groupe GitLab, ou organisation / utilisateur GitHub. */
  namespace: string;
  repoName: string;
  visibility: VcsVisibility;
  /** Lier un dépôt existant plutôt que d'en créer un. */
  linkExisting?: boolean;
  /** true si le namespace a été confirmé par l'API ; false = « à confirmer ». */
  namespaceConfirmed: boolean;
  cloneUrl?: string;
  webUrl?: string;
  lastCommitSha?: string;
  lastCommitAt?: string;
  repoStatus?: VcsRepoStatus;
  repoError?: string;
}

export interface VcsGitlabDefaults {
  instanceUrl: string;
  defaultGroup: string;
  defaultVisibility: VcsVisibility;
  allowOtherGroups: boolean;
}

export interface VcsGithubDefaults {
  apiBase: string;
  defaultOrg: string;
  defaultVisibility: VcsVisibility;
  allowOtherOrgs: boolean;
}

/** Réglages d'administration GitLab / GitHub (sans jetons en clair). */
export interface VcsAdminSettings {
  defaultProvider: VcsProvider;
  gitlab: VcsGitlabDefaults;
  github: VcsGithubDefaults;
  allowPublicRepos: boolean;
  allowOverrides: boolean;
  allowPmCreateRepo: boolean;
  autoCreateOnValidation: boolean;
}

export type VcsTokenSource = "admin" | "env" | "none";

/** État d'un jeton VCS exposé à l'administration : jamais le secret. */
export interface VcsTokenStatus {
  configured: boolean;
  /** Quatre derniers caractères uniquement, jamais le jeton complet. */
  hint: string | null;
  source: VcsTokenSource;
}

/** Secret chiffré AES-256-GCM, seul format autorisé en base JSON. */
export interface EncryptedSecret {
  v: 1;
  alg: "aes-256-gcm";
  iv: string;
  tag: string;
  data: string;
}

export type VcsTokenSecrets = Partial<Record<VcsProvider, EncryptedSecret>>;

/** Fiche de déclaration de projet (champs PROJECTOR + rubriques du mandat d'initialisation HERMES). */
export interface ProjectDeclaration {
  id: string;
  projectId?: string;
  status: DeclarationStatus;
  projectName: string;
  shortDescription: string;
  requester: string;
  mandantUserId?: string;
  chefDeProjetId: string;
  scenarioId: string;
  approach: HermesApproach;
  portfolioId?: string;
  startDate: string;
  endDate: string;
  budget?: number;
  budgetHours?: number;
  documentLocale?: DocumentLocale;
  /** Contexte — Raison de l'initialisation du projet (gabarit HERMES). */
  context: string;
  /** Objectifs de la phase d'initialisation (gabarit HERMES). */
  objectives: string;
  /** Conditions-cadres (gabarit HERMES). */
  constraints: string;
  /** Besoins en ressources (gabarit HERMES). */
  resourceNeeds: string;
  /** Délais (gabarit HERMES). */
  deadlines: string;
  /** Risques (gabarit HERMES). */
  risks: string;
  /** Champ PROJECTOR : périmètre. */
  scope: string;
  /** Champ PROJECTOR : exclusions. */
  exclusions: string;
  /** Champ PROJECTOR : parties prenantes. */
  stakeholders: string;
  /** Champ PROJECTOR : bénéfices attendus. */
  expectedBenefits: string;
  softwareDevelopment: boolean;
  vcs?: ProjectVcsLocation;
  documentId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  submittedBy?: string;
  validatedAt?: string;
  validatedBy?: string;
}

export interface SaveDeclarationInput {
  projectName: string;
  shortDescription: string;
  requester?: string;
  mandantUserId?: string;
  chefDeProjetId: string;
  scenarioId: string;
  approach: HermesApproach;
  portfolioId?: string;
  startDate: string;
  endDate: string;
  budget?: number;
  budgetHours?: number;
  documentLocale?: DocumentLocale;
  context: string;
  objectives: string;
  constraints: string;
  resourceNeeds: string;
  deadlines: string;
  risks: string;
  scope: string;
  exclusions: string;
  stakeholders: string;
  expectedBenefits: string;
  softwareDevelopment: boolean;
  vcs?: Partial<ProjectVcsLocation>;
}

export type HermesPhaseId =
  | "initialisation"
  | "conception"
  | "realisation"
  | "deploiement"
  | "execution"
  | "cloture";

export type ProjectStatus = "planifie" | "en_cours" | "en_pause" | "termine";

export type BudgetStatus = "draft" | "pending_mandant" | "approved";

export type BudgetRevisionStatus =
  | "pending_mandant"
  | "approved"
  | "rejected"
  | "superseded";

export type PhaseValidationStatus = "submitted" | "approved" | "rejected";

export type PhaseValidationMode = "online" | "session";

export type ProjectDocumentType =
  | "pv_validation_phase"
  | "accord_budget_mandant";

export type ProjectDocumentStatus = "pending_signature" | "signed";

export type TaskStatus = "a_faire" | "en_cours" | "termine" | "bloque";

export type PortfolioStatus = "actif" | "archive";

export interface HermesPhase {
  id: HermesPhaseId;
  label: string;
  description: string;
  order: number;
}

export interface Project {
  id: string;
  portfolioId?: string;
  name: string;
  description: string;
  scenarioId?: string;
  approach: HermesApproach;
  status: ProjectStatus;
  currentPhase: HermesPhaseId;
  progress: number;
  startDate: string;
  endDate?: string;
  chefDeProjet: string;
  chefDeProjetId?: string;
  mandant: string;
  mandantUserId?: string;
  budget?: number;
  budgetHours?: number;
  budgetStatus: BudgetStatus;
  budgetApprovedAt?: string;
  budgetApprovedBy?: string;
  budgetSignature?: string;
  tasksTotal: number;
  tasksCompleted: number;
  createdBy: string;
  createdAt: string;
  /** Langue des documents HERMES générés (défaut : fr). */
  documentLocale?: DocumentLocale;
  /** Espace Microsoft Teams du projet (équipe ou canal), s'il a été créé. */
  teams?: import("./integrations").ProjectTeamsWorkspace;
  /** Projet de développement logiciel (dépôt GitLab ou GitHub). */
  softwareDevelopment?: boolean;
  vcs?: ProjectVcsLocation;
  declarationId?: string;
}

/** Langue d'un projet : libellés HERMES et documents générés. */
export type DocumentLocale = import("@/lib/i18n/config").Locale;

export interface GeneratedDocument {
  id: string;
  projectId: string;
  templateId: string;
  outcomeKey: string;
  phase: HermesPhaseId;
  validationId: string;
  /** Origine du document : quality gate de phase, ou fiche de déclaration. */
  kind?: "phase" | "declaration";
  locale: DocumentLocale;
  version: number;
  title: string;
  contentMarkdown: string;
  /** Fichier Word HERMES généré (generated-documents/…). */
  hasDocx?: boolean;
  /** Origine du fichier Word : généré depuis le gabarit ou importé manuellement. */
  docxSource?: "generated" | "uploaded";
  /** Nom du fichier .docx importé (si docxSource = uploaded). */
  uploadedFileName?: string;
  wordTemplateFile?: string;
  milestone?: string;
  signatureText?: string;
  generatedBy: string;
  generatedByName: string;
  generatedAt: string;
  updatedAt?: string;
  updatedBy?: string;
  updatedByName?: string;
}

export interface UpdateGeneratedDocumentInput {
  title?: string;
  contentMarkdown?: string;
}

export type DependencyType = "FS" | "SS" | "FF" | "SF";

export interface Task {
  id: string;
  projectId: string;
  title: string;
  module: string;
  moduleId?: string;
  phase: HermesPhaseId;
  status: TaskStatus;
  progress: number;
  comments?: string;
  templateId?: string;
  order?: number;
  assigneeId?: string;
  startDate?: string;
  dueDate?: string;
  durationDays?: number;
  startedAt?: string;
  completedAt?: string;
  updatedAt?: string;
  /** Date de la notification « tâche en retard » (évite les doublons). */
  overdueNotifiedAt?: string;
  /** Charge prévue actuelle (heures de travail), fixée par le chef de projet. */
  estimatedHours?: number;
  /** Charge prévue initiale (première valeur fixée) : référence des écarts d'estimation. */
  initialEstimatedHours?: number;
  /** Origine : instanciée depuis le scénario HERMES ou créée manuellement. */
  source?: TaskSource;
  description?: string;
  createdAt?: string;
  createdBy?: string;
}

export type TaskSource = "hermes" | "manual";

/** Tâche manuelle supprimée : archivée avec ses activités et dépendances (historique). */
export interface DeletedTaskRecord {
  task: Task;
  activities: Activity[];
  dependencies: TaskDependency[];
  /** Saisies de temps actives au moment de la suppression (conservées). */
  timeEntryCount: number;
  deletedAt: string;
  deletedBy: string;
}

export interface CreateManualTaskInput {
  title: string;
  description?: string;
  phase: HermesPhaseId;
  module?: string;
  moduleId?: string;
  assigneeId?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  durationDays?: number | null;
  estimatedHours?: number | null;
  status?: TaskStatus;
  predecessorIds?: string[];
}

export interface UpdateTaskDefinitionInput {
  title?: string;
  description?: string | null;
  phase?: HermesPhaseId;
  module?: string | null;
}

export type EstimateRevisionReason =
  | "initial"
  | "unforeseen"
  | "scope_change"
  | "estimation_error"
  | "other";

export const ESTIMATE_REVISION_REASONS: EstimateRevisionReason[] = [
  "unforeseen",
  "scope_change",
  "estimation_error",
  "other",
];

/** Historique des modifications de la charge prévue d'une tâche. */
export interface TaskEstimateRevision {
  id: string;
  taskId: string;
  projectId: string;
  previousHours: number | null;
  newHours: number | null;
  reason: EstimateRevisionReason;
  reasonText?: string;
  changedBy: string;
  changedAt: string;
}

/** Temps passé saisi sur une tâche (supprimé logiquement : jamais effacé). */
export interface TimeEntry {
  id: string;
  taskId: string;
  projectId: string;
  /** Personne pour laquelle le temps est saisi. */
  userId: string;
  /** Jour travaillé (AAAA-MM-JJ). */
  date: string;
  durationMinutes: number;
  comment?: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  deletedAt?: string;
  deletedBy?: string;
}

export interface TimeEntryInput {
  date: string;
  durationMinutes: number;
  comment?: string;
  userId?: string;
}

export interface TaskDependency {
  id: string;
  projectId: string;
  predecessorId: string;
  successorId: string;
  type: DependencyType;
  lagDays: number;
  createdAt: string;
}

export interface CreateTaskDependencyInput {
  predecessorId: string;
  successorId: string;
  type?: DependencyType;
  lagDays?: number;
}

export interface TaskScheduleNode {
  taskId: string;
  earlyStart?: string;
  earlyFinish?: string;
  lateStart?: string;
  lateFinish?: string;
  slackDays?: number;
  isCritical?: boolean;
}

export interface ProjectScheduleSummary {
  projectId: string;
  projectEnd?: string;
  criticalTaskIds: string[];
  nodes: TaskScheduleNode[];
  dependencies: TaskDependency[];
}

export interface BaselineTaskSnapshot {
  taskId: string;
  startDate?: string;
  dueDate?: string;
  durationDays?: number;
  progress: number;
}

export interface ProjectBaseline {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  createdAt: string;
  createdBy: string;
  snapshots: BaselineTaskSnapshot[];
}

export interface CreateProjectBaselineInput {
  name: string;
  description?: string;
}

export interface GanttTimeline {
  startDate: string;
  endDate: string;
  totalDays: number;
}

export interface GanttBarPosition {
  leftPercent: number;
  widthPercent: number;
}

export interface GanttTaskRow {
  task: Task;
  bar?: GanttBarPosition;
  baselineBar?: GanttBarPosition;
  progress: number;
  isCritical: boolean;
  startVarianceDays?: number;
  finishVarianceDays?: number;
}

export interface Activity {
  id: string;
  taskId: string;
  title: string;
  assigneeId?: string;
  progress: number;
  status: TaskStatus;
  comments?: string;
  startDate?: string;
  dueDate?: string;
  startedAt?: string;
  completedAt?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface UpdateTaskInput {
  status?: TaskStatus;
  progress?: number;
  comments?: string;
  startDate?: string | null;
  dueDate?: string | null;
  durationDays?: number | null;
}

export interface CreateActivityInput {
  title: string;
  assigneeId?: string;
  startDate?: string;
  dueDate?: string;
}

export interface UpdateActivityInput {
  title?: string;
  assigneeId?: string | null;
  progress?: number;
  status?: TaskStatus;
  comments?: string;
  startDate?: string | null;
  dueDate?: string | null;
}

export type SkillLevel = "debutant" | "intermediaire" | "confirme" | "expert";

export interface ResourceGroup {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSkill {
  id: string;
  userId: string;
  groupId: string;
  level: SkillLevel;
}

export interface ResourceProfile {
  userId: string;
  weeklyCapacityPercent: number;
  notes?: string;
  updatedAt: string;
}

export interface CreateResourceGroupInput {
  name: string;
  description: string;
}

export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  debutant: "Débutant",
  intermediaire: "Intermédiaire",
  confirme: "Confirmé",
  expert: "Expert",
};

export interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  completedTasks: number;
  pendingTasks: number;
  upcomingDeadlines: number;
  myOverdueTasks: number;
  pendingPvDocuments: number;
}

export interface PendingPvDocumentItem {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  phase: HermesPhaseId;
  sessionDate: string;
  createdAt: string;
}

export interface CreateProjectInput {
  name: string;
  description: string;
  scenarioId: string;
  approach: HermesApproach;
  portfolioId?: string;
  mandant: string;
  mandantUserId?: string;
  chefDeProjetId: string;
  startDate: string;
  endDate?: string;
  budget?: number;
  budgetHours?: number;
  documentLocale?: DocumentLocale;
  softwareDevelopment?: boolean;
  vcs?: ProjectVcsLocation;
  declarationId?: string;
}

export type QualityGateCheckStatus = "ok" | "pending" | "blocked";

export interface QualityGateCheckItem {
  id: string;
  label: string;
  status: QualityGateCheckStatus;
  detail?: string;
}

export interface PhaseValidation {
  id: string;
  projectId: string;
  fromPhase: HermesPhaseId;
  toPhase: HermesPhaseId;
  status: PhaseValidationStatus;
  mode: PhaseValidationMode;
  checklistSnapshot: QualityGateCheckItem[];
  submitComment?: string;
  submittedBy: string;
  submittedAt: string;
  sessionDate?: string;
  recordedBy?: string;
  signatureText?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionComment?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  pvDocumentId?: string;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  validationId?: string;
  type: ProjectDocumentType;
  title: string;
  phase: HermesPhaseId;
  status: ProjectDocumentStatus;
  sessionDate: string;
  sessionMandantSignature?: string;
  sessionNotes?: string;
  pvSignatureText?: string;
  assignedToUserId: string;
  createdBy: string;
  createdAt: string;
  signedAt?: string;
  signedBy?: string;
}

export interface SessionPhaseValidationInput {
  sessionDate: string;
  mandantSignatureText: string;
  comment?: string;
}

export interface SignProjectDocumentInput {
  pvSignatureText: string;
  notes?: string;
}

export interface BudgetRevision {
  id: string;
  projectId: string;
  amountCHF: number;
  hoursForfait?: number;
  reason?: string;
  status: BudgetRevisionStatus;
  requestedBy: string;
  requestedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  signatureText?: string;
  rejectionComment?: string;
}

export interface AuditLogEntry {
  id: string;
  projectId?: string;
  action: string;
  actorId: string;
  actorName: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export type NotificationKind =
  | "task_assigned"
  | "phase_submitted"
  | "phase_approved"
  | "phase_rejected"
  | "budget_revision_requested"
  | "budget_revision_approved"
  | "budget_approval_required"
  | "document_pv_pending"
  | "invitation_accepted"
  | "task_overdue"
  | "report_available";

/** Paramètres d'une notification, traduits à l'affichage dans la langue du destinataire. */
export type NotificationParams = Record<string, string | number>;

export interface Notification {
  id: string;
  userId: string;
  kind: NotificationKind;
  /** Texte figé (français) pour les anciennes notifications sans paramètres. */
  title: string;
  message: string;
  params?: NotificationParams;
  href?: string;
  projectId?: string;
  readAt?: string;
  createdAt: string;
}

export type AnnexCategory =
  | "contrat"
  | "offre"
  | "compte_rendu"
  | "specification"
  | "autre";

export const ANNEX_CATEGORIES: AnnexCategory[] = [
  "contrat",
  "offre",
  "compte_rendu",
  "specification",
  "autre",
];

export interface AnnexDocumentVersion {
  version: number;
  /** Nom de fichier interne généré (jamais dérivé du nom fourni par l'utilisateur). */
  storedName: string;
  originalName: string;
  mimeType: string;
  size: number;
  sha256: string;
  comment?: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
}

export type ProjectFolderKind = "general" | "phase" | "custom";

/**
 * Dossier documentaire d'un projet : un dossier « Général », un dossier par phase HERMES
 * (créés automatiquement) et des sous-dossiers personnalisés (un niveau) dans ceux-ci.
 */
export interface ProjectFolder {
  id: string;
  projectId: string;
  kind: ProjectFolderKind;
  phase?: HermesPhaseId;
  /** Dossier parent (général ou phase) pour un sous-dossier personnalisé. */
  parentId?: string;
  /** Nom saisi (sous-dossiers personnalisés uniquement ; les autres sont traduits). */
  name?: string;
  order: number;
  createdAt: string;
  createdBy?: string;
}

export type PhaseFolderStatus = "completed" | "current" | "upcoming";

/** Document annexe d'un projet (hors livrables HERMES générés). */
export interface AnnexDocument {
  id: string;
  projectId: string;
  /** Dossier principal de classement. */
  folderId: string;
  title: string;
  description?: string;
  category: AnnexCategory;
  /** Phases HERMES concernées ; liste vide = toutes les phases. */
  phases: HermesPhaseId[];
  versions: AnnexDocumentVersion[];
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  deletedBy?: string;
}

export type EntraMappingType = "appRole" | "group";

/** Correspondance App Role / groupe Entra → rôle PROJECTOR. */
export interface EntraRoleMapping {
  id: string;
  type: EntraMappingType;
  /** Valeur du rôle d'application (claim `roles`) ou ID d'objet du groupe (claim `groups`). */
  value: string;
  role: import("@/lib/auth/permissions").UserRole;
  label?: string;
  createdAt: string;
}

/** Politique pour un utilisateur Entra inconnu (ni lié, ni invité, ni couvert par une correspondance). */
export type EntraUnknownUserPolicy = "deny" | "pending";

export interface EntraSettings {
  unknownUserPolicy: EntraUnknownUserPolicy;
  mappings: EntraRoleMapping[];
}

export type InvitationEmailStatus = "sent" | "failed" | "not_configured";

export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";

export interface Invitation {
  id: string;
  email: string;
  name?: string;
  role: import("@/lib/auth/permissions").UserRole;
  permissions: import("@/lib/auth/permissions").Permission[];
  locale: import("@/lib/i18n/config").Locale;
  message?: string;
  /** Empreinte SHA-256 du jeton ; le jeton brut n'est jamais stocké. */
  tokenHash: string;
  invitedBy: string;
  invitedByName: string;
  createdAt: string;
  expiresAt: string;
  acceptedAt?: string;
  acceptedUserId?: string;
  revokedAt?: string;
  emailStatus?: InvitationEmailStatus;
  emailError?: string;
  lastSentAt?: string;
}

/** Invitation exposée à l'interface (sans empreinte du jeton). */
export type InvitationSummary = Omit<Invitation, "tokenHash"> & {
  status: InvitationStatus;
};

export interface QualityGateContext {
  projectId: string;
  currentPhase: HermesPhaseId;
  nextPhase: HermesPhaseId | null;
  approach: HermesApproach;
  gateLabel: string;
  milestone?: string;
  isTerminal: boolean;
  checklist: QualityGateCheckItem[];
  checklistReady: boolean;
  checklistReadyForSession: boolean;
  budgetStatus: BudgetStatus;
  activeValidation: PhaseValidation | null;
  canAdvance: boolean;
  pendingPvDocuments: number;
}

export interface ApproveBudgetInput {
  signatureText: string;
}

export interface ConfirmBudgetInput {
  validationDate: string;
  mandantSignatureText: string;
  comment?: string;
}

export interface SubmitPhaseGateInput {
  comment?: string;
}

export interface ApprovePhaseGateInput {
  signatureText: string;
}

export interface RejectPhaseGateInput {
  comment: string;
}

export interface RequestBudgetRevisionInput {
  amountCHF: number;
  hoursForfait?: number;
  reason?: string;
}

export interface Portfolio {
  id: string;
  name: string;
  description: string;
  status: PortfolioStatus;
  owner: string;
  ownerId?: string;
  sharedResourceIds?: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePortfolioInput {
  name: string;
  description: string;
  ownerId: string;
}

export interface PortfolioStats {
  projectCount: number;
  activeProjects: number;
  averageProgress: number;
  totalBudget: number;
}

export const PORTFOLIO_STATUS_LABELS: Record<PortfolioStatus, string> = {
  actif: "Actif",
  archive: "Archivé",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planifie: "Planifié",
  en_cours: "En cours",
  en_pause: "En pause",
  termine: "Terminé",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  a_faire: "À faire",
  en_cours: "En cours",
  termine: "Terminé",
  bloque: "Bloqué",
};

export * from "./integrations";
