import { Fragment } from "react";
import * as Actions from "../actionCreators";
import { Hr, Node, Parent } from "./ContextMenu";
import { useActionCreator, useTypedSelector } from "../hooks";
import * as Selectors from "../selectors";
import { MessageKey, useT } from "../i18n";

const { ipcRenderer } = window.require("electron");

type Transition = "gapless" | "fade3" | "fade6";

const TRANSITIONS: Array<[Transition, MessageKey]> = [
  ["gapless", "transitionGapless"],
  ["fade3", "transitionFade3"],
  ["fade6", "transitionFade6"],
];

const PlaybackContextMenu = () => {
  const t = useT();
  const previous = useActionCreator(Actions.previous);
  const play = useActionCreator(Actions.play);
  const pause = useActionCreator(Actions.pause);
  const stop = useActionCreator(Actions.stop);
  const next = useActionCreator(Actions.next);
  const seekForward = useActionCreator(Actions.seekForward);
  const seekBackward = useActionCreator(Actions.seekBackward);
  const nextN = useActionCreator(Actions.nextN);
  const transition = useTypedSelector(Selectors.getTransition);
  const setTransition = useActionCreator((mode: Transition) => ({
    type: "SET_TRANSITION" as const,
    mode,
  }));
  return (
    <Fragment>
      <Node label={t("previous")} hotkey="Z" onClick={previous} />
      <Node label={t("play")} hotkey="X" onClick={play} />
      <Node label={t("pause")} hotkey="C" onClick={pause} />
      <Node label={t("stop")} hotkey="V" onClick={stop} />
      <Node label={t("next")} hotkey="B" onClick={next} />
      <Hr />
      <Parent label={t("transition")}>
        {TRANSITIONS.map(([mode, label]) => (
          <Node
            key={mode}
            label={t(label)}
            checked={transition === mode}
            onClick={() => {
              setTransition(mode);
              ipcRenderer.invoke("setTransition", { mode }).catch(() => {});
            }}
          />
        ))}
      </Parent>
      <Hr />
      {/*
    <Node label="Stop w/ fadeout" hotkey="Shift+V" />
    <Node label="Stop after current" hotkey="Ctrl+V" />
    */}
      <Node
        label={t("back5")}
        hotkey={t("keyLeft")}
        onClick={() => seekBackward(5)}
      />
      <Node
        label={t("forward5")}
        hotkey={t("keyRight")}
        onClick={() => seekForward(5)}
      />
      {/*
    <Node label="Start of list" hotkey="Ctrl+Z" />
    */}
      <Node label={t("back10Tracks")} hotkey="Num. 1" onClick={() => nextN(-10)} />
      <Node label={t("forward10Tracks")} hotkey="Num. 3" onClick={() => nextN(10)} />
      {/*
    <Hr />
    <Node label="Jump to time" hotkey="Ctrl+J" />
    <Node label="Jump to file" hotkey="J" />
    */}
    </Fragment>
  );
};

export default PlaybackContextMenu;
