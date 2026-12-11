import { WscWoodBlindSchematic } from "../WscWoodBlindSchematic";
import { WscRollerShadeSchematic } from "./WscRollerShadeSchematic";
import { WscRomanShadeSchematic } from "./WscRomanShadeSchematic";
import { WscVerticalBlindSchematic } from "./WscVerticalBlindSchematic";
import type { WscSchematicProps } from "./WscSchematicParts";

/** Live product drawing that matches the category's real look. */
export function WscBlindSchematic(props: WscSchematicProps) {
  switch (props.spec.kind) {
    case "roller":
      return <WscRollerShadeSchematic {...props} />;
    case "roman":
      return <WscRomanShadeSchematic {...props} />;
    case "vertical":
      return <WscVerticalBlindSchematic {...props} />;
    default:
      return <WscWoodBlindSchematic {...props} />;
  }
}
