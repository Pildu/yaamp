import builtin from "../../../presets/builtin.json";
import * as Actions from "../../actionCreators";
import { Node, Parent, Hr } from "../ContextMenu";
import ContextMenuTarget from "../ContextMenuTarget";
import { useActionCreator } from "../../hooks";
import { useT } from "../../i18n";

const PresetsContextMenu = () => {
  const t = useT();
  const openEqfFileDialog = useActionCreator(Actions.openEqfFileDialog);
  const downloadPreset = useActionCreator(Actions.downloadPreset);
  const setEqFromObject = useActionCreator(Actions.setEqFromObject);
  return (
    <ContextMenuTarget
      top
      id="presets-context"
      renderMenu={() => (
        <>
          <Parent label={t("presetLoad")}>
            {builtin.presets.map((preset) => (
              <Node
                key={preset.name}
                onClick={() => setEqFromObject(preset)}
                label={preset.name}
              />
            ))}
            <Hr />
            <Node onClick={openEqfFileDialog} label={t("presetFromEqf")} />
          </Parent>
          <Node onClick={downloadPreset} label={t("presetSave")} />
        </>
      )}
    >
      <div id="presets" />
    </ContextMenuTarget>
  );
};

export default PresetsContextMenu;
