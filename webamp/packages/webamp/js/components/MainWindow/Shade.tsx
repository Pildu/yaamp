import { memo } from "react";
import ClickedDiv from "../ClickedDiv";

import * as Actions from "../../actionCreators";
import { useActionCreator } from "../../hooks";
import { useT } from "../../i18n";

const Shade = memo(() => {
  const t = useT();
  const handleClick = useActionCreator(Actions.toggleMainWindowShadeMode);
  return (
    <ClickedDiv
      id="shade"
      onMouseDown={handleClick}
      onDoubleClick={(e) => e.stopPropagation()}
      title={t("tipShade")}
    />
  );
});

export default Shade;
