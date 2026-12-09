import { memo } from "react";
import ClickedDiv from "../ClickedDiv";
import { useActionCreator } from "../../hooks";

import * as Actions from "../../actionCreators";
import { useT } from "../../i18n";

const Close = memo(() => {
  const t = useT();
  const close = useActionCreator(Actions.close);
  return <ClickedDiv id="close" onClick={close} title={t("tipClose")} />;
});

export default Close;
