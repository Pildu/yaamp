import { memo } from "react";
import * as Actions from "../../actionCreators";
import { useActionCreator } from "../../hooks";
import { useT } from "../../i18n";

const ActionButtons = memo(() => {
  const t = useT();
  const previous = useActionCreator(Actions.previous);
  const play = useActionCreator(Actions.play);
  const pause = useActionCreator(Actions.pause);
  const next = useActionCreator(Actions.next);
  const stop = useActionCreator(Actions.stop);
  return (
    <div className="actions">
      <div id="previous" onClick={previous} title={t("tipPrevious")} />
      <div id="play" onClick={play} title={t("play")} />
      <div id="pause" onClick={pause} title={t("pause")} />
      <div id="stop" onClick={stop} title={t("stop")} />
      <div id="next" onClick={next} title={t("tipNext")} />
    </div>
  );
});

export default ActionButtons;
