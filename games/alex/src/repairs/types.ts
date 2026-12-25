export interface RepairProps {
  chapter: number;
  onSolved: () => void;
}

export interface ChapterRepairProps {
  solved: boolean;
  onComplete: () => void;
}
