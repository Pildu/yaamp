import { memo } from "react";
import ClickedDiv from "../ClickedDiv";
import * as Actions from "../../actionCreators";
import { useActionCreator } from "../../hooks";
import { useT } from "../../i18n";

const Minimize = memo(() => {
  const t = useT();
  const minimize = useActionCreator(Actions.minimize);
  return <ClickedDiv id="minimize" title={t("tipMinimize")} onClick={minimize} />;
});

export default Minimize;
