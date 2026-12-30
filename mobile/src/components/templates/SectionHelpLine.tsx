import React from "react";
import type { Section } from "../../db/types";
import { SECTION_HELP } from "../../workout/labels";
import { P } from "../P";

/** Under the item editor's section tabs, whenever they show: what the picked section changes */
export const SectionHelpLine = ({ section }: { section: Section }) => (
  <P className="text-[13px] text-[#8e8e93]">{SECTION_HELP[section]}</P>
);
