import { memo } from "react";
import classnames from "classnames";

import * as Actions from "../../actionCreators";
import * as Selectors from "../../selectors";
import { useActionCreator, useTypedSelector } from "../../hooks";
import { useT } from "../../i18n";

const { ipcRenderer } = window.require("electron");

// Yaamp: кнопка Eject запускает «Мою волну» и подсвечивается (спрайт
// нажатой кнопки из скина), пока она играет. Если волна уже играет, клик
// ставит её на паузу или продолжает. Shift+клик открывает файлы, как раньше.
const Eject = memo(() => {
  const t = useT();
  const openMediaFileDialog = useActionCreator(Actions.openMediaFileDialog);
  const pause = useActionCreator(Actions.pause);
  const myWave = useTypedSelector(Selectors.getMyWaveActive);

  const handleClick = (e: React.MouseEvent) => {
    if (e.shiftKey) {
      openMediaFileDialog();
    } else if (myWave) {
      pause();
    } else {
      ipcRenderer.invoke("setMywave").catch(() => {});
    }
  };

  return (
    <div
      id="eject"
      className={classnames({ "wave-active": myWave })}
      onClick={handleClick}
      title={t("tipEject")}
    />
  );
});

export default Eject;
