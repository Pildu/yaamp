import { memo } from "react";
import classnames from "classnames";
import * as Actions from "../../actionCreators";
import * as Selectors from "../../selectors";
import ContextMenuWraper from "../ContextMenuWrapper";
import { Node } from "../ContextMenu";
import { useTypedSelector, useActionCreator } from "../../hooks";
import { useT } from "../../i18n";

const Repeat = memo(() => {
  const t = useT();
  const repeat = useTypedSelector(Selectors.getRepeat);
  const handleClick = useActionCreator(Actions.toggleRepeat);
  return (
    <ContextMenuWraper
      renderContents={() => (
        <Node
          checked={repeat}
          label={t("repeat")}
          onClick={handleClick}
          hotkey="(R)"
        />
      )}
    >
      <div
        id="repeat"
        className={classnames({ selected: repeat })}
        onClick={handleClick}
        title={t("tipRepeat")}
      />
    </ContextMenuWraper>
  );
});

export default Repeat;
