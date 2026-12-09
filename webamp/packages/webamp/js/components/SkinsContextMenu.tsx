import * as Actions from "../actionCreators";
import * as Selectors from "../selectors";
import { Hr, Node, Parent } from "./ContextMenu";
import { useActionCreator, useTypedSelector } from "../hooks";
import { WINDOWS } from "../constants";
import { toggleWindowAndSave } from "../yaampPersistence";


const SkinContextMenu = () => {
  const loadDefaultSkin = useActionCreator(Actions.loadDefaultSkin);
  const openSkinFileDialog = useActionCreator(Actions.openSkinFileDialog);
  const setSkin = useActionCreator(Actions.setSkinFromUrl);

  const availableSkins = useTypedSelector(Selectors.getAvaliableSkins);
  const catalogOpen = useTypedSelector(
    (state) => Selectors.getWindowOpen(state)(WINDOWS.SKINS)
  );
  const toggleCatalog = useActionCreator(() => toggleWindowAndSave(WINDOWS.SKINS));
  return (
    <Parent label="Skins">
      <Node onClick={toggleCatalog} label="Каталог скинов…" checked={catalogOpen} hotkey="Alt+K" />
      <Node onClick={openSkinFileDialog} label="Load Skin..." />
      <Hr />
      <Node onClick={loadDefaultSkin} label={"<Base Skin>"} />
      {availableSkins.map((skin) => (
        <Node
          key={skin.url}
          onClick={() => setSkin(skin.url)}
          label={skin.name}
        />
      ))}
    </Parent>
  );
};
export default SkinContextMenu;
