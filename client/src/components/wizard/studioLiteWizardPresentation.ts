import type { TranslationDictionary } from "../../i18n";
import type { WizardPresentation } from "./WizardContainer";

export type WizardStepNumber = 1 | 2 | 3 | 4 | 5;

export function getStudioLiteWizardPresentation(
  copy: TranslationDictionary["uiText"]["wizardContainer"],
): WizardPresentation<WizardStepNumber> {
  return {
    title: copy.studioLiteWizard,
    brandLabel: copy.cempaStudioLite,
    stepsLabel: copy.wizardSteps,
    steps: [
      { id: 1, label: copy.yourStory },
      { id: 2, label: copy.narrativeDirection },
      { id: 3, label: copy.visualDirection },
      { id: 4, label: copy.audioFinishing },
      { id: 5, label: copy.reviewGenerate },
    ],
    formatCounter: (position, _total, label) =>
      copy.stepOf5.replace("{0}", () => String(position)).replace("{1}", () => label),
    backLabel: copy.back,
    nextLabel: copy.next,
    finalActionLabel: copy.generateVideo,
    footerHint: copy.yourSelectionsAreSavedAutomaticallyInYour,
  };
}
