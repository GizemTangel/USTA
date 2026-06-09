export interface SurveyField {
  id: string;
  label: string;
  type: "text" | "scale" | "boolean" | "number";
  required: boolean;
}

export interface Survey {
  title: string;
  fields: SurveyField[];
  scale_name?: string;
  url: string | null;
}

export class SurveyBuilder {
  build(scaleName: string, variables: string[]): Survey {
    const fields: SurveyField[] = [
      { id: "participant_id", label: "Katılımcı ID", type: "text", required: true },
      { id: "age", label: "Yaş", type: "number", required: true },
      { id: "gender", label: "Cinsiyet", type: "boolean", required: true },
    ];

    variables.forEach((v, i) => {
      fields.push({
        id: `var_${i}`,
        label: v,
        type: "scale",
        required: true,
      });
    });

    return {
      title: `${scaleName} Anketi`,
      fields,
      scale_name: scaleName,
      url: null,
    };
  }
}