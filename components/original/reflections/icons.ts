import type { ComponentType } from "react";
import OriginCleaning from "@/components/original/icons/origin/Cleaning";
import OriginCreativity from "@/components/original/icons/origin/Creativity";
import OriginDate from "@/components/original/icons/origin/Date";
import OriginFamily from "@/components/original/icons/origin/Family";
import OriginFriends from "@/components/original/icons/origin/Friends";
import OriginFitness from "@/components/original/icons/origin/Fitness";
import OriginEating from "@/components/original/icons/origin/Eating";
import OriginHealth from "@/components/original/icons/origin/Health";
import OriginHelpingOthers from "@/components/original/icons/origin/HelpingOthers";
import OriginMusic from "@/components/original/icons/origin/Music";
import OriginNature from "@/components/original/icons/origin/Nature";
import OriginPartner from "@/components/original/icons/origin/Partner";
import OriginParty from "@/components/original/icons/origin/Party";
import OriginPet from "@/components/original/icons/origin/Pet";
import OriginRelaxing from "@/components/original/icons/origin/Relaxing";
import OriginSelfCare from "@/components/original/icons/origin/SelfCare";
import OriginSpirituality from "@/components/original/icons/origin/Spirituality";
import OriginTimeAlone from "@/components/original/icons/origin/TimeAlone";
import OriginTravel from "@/components/original/icons/origin/Travel";
import OriginWork from "@/components/original/icons/origin/Work";
import Level0 from "@/components/original/icons/Levels/Level0";
import Level1 from "@/components/original/icons/Levels/Level1";
import Level2 from "@/components/original/icons/Levels/Level2";
import Level3 from "@/components/original/icons/Levels/Level3";
import Level4 from "@/components/original/icons/Levels/Level4";
import Feeling0 from "@/components/original/icons/Moods/Feeling0";
import Feeling1 from "@/components/original/icons/Moods/Feeling1";
import Feeling2 from "@/components/original/icons/Moods/Feeling2";
import Feeling3 from "@/components/original/icons/Moods/Feeling3";
import Feeling4 from "@/components/original/icons/Moods/Feeling4";

export const levelIcons = [Level0, Level1, Level2, Level3, Level4];
export const feelingIcons = [Feeling0, Feeling1, Feeling2, Feeling3, Feeling4];
export const originIcons: Record<string, ComponentType<{ active: boolean }>> = {
  work: OriginWork,
  relaxing: OriginRelaxing,
  family: OriginFamily,
  friends: OriginFriends,
  date: OriginDate,
  pet: OriginPet,
  fitness: OriginFitness,
  "self-care": OriginSelfCare,
  partner: OriginPartner,
  travel: OriginTravel,
  nature: OriginNature,
  party: OriginParty,
  music: OriginMusic,
  eating: OriginEating,
  cleaning: OriginCleaning,
  creativity: OriginCreativity,
  spirituality: OriginSpirituality,
  "time alone": OriginTimeAlone,
  "helping others": OriginHelpingOthers,
  health: OriginHealth,
};
