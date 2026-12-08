import { ReactNode, useState, useEffect, useLayoutEffect, useCallback } from "react";
import ContextMenu from "./ContextMenu";

declare global {
  interface Window {
    updateElectronWindowBounds?: () => void;
    getContextMenuArea?: () => MenuArea;
  }
}

// Доступная для меню область в пикселях страницы.
type MenuArea = { left: number; top: number; right: number; bottom: number };

// Позиция меню по одной оси в пределах [min, max].
function placeMenu(click: number, size: number, min: number, max: number) {
  if (size <= 0 || click + size <= max + 1) {
    return click;
  }
  if (click - size >= min) {
    return click - size;
  }
  return Math.max(min, max - size);
}

interface Props {
  renderContents(): ReactNode;
  children: ReactNode;
  // Yaamp: если вернёт false, клик уходит выше (например, к главному меню).
  shouldOpen?: () => boolean;
  className?: string;
  // Yaamp: открывать меню обычным кликом — под элементом, а если внизу
  // не хватает места, над ним.
  openOnClick?: boolean;
  style?: React.CSSProperties;
  title?: string;
}

// Trigger a context menu at the user's cursor position when the user right
// clicks within this component.
// For a component that triggers relative to a given component when the user
// left-clicks see `<ContextMenuTarget />`.

// TODO: Consider using nested contexts to ensure we don't ever have multiple
// non-nested context menus open at a time.
export default function ContextMenuWraper({
  children,
  renderContents,
  shouldOpen,
  openOnClick,
  style,
  ...passThroughProps
}: Props) {
  const [openPosition, setOpenPosition] = useState<{
    x: number;
    y: number;
    // Верх элемента, над которым меню открывается, если не помещается ниже.
    aboveY?: number;
  } | null>(null);

  const [menuPosition, setMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const closeMenu = useCallback(() => {
    setOpenPosition(null);
    setMenuPosition(null);
    window.updateElectronWindowBounds?.();
  }, []);

  const handleGlobalClick = useCallback(
    (e: MouseEvent) => {
      if (e.button !== 2) {
        if (e.target instanceof Element && e.target.id !== "notClose") {
          closeMenu();
        }
      }
    },
    [closeMenu]
  );

  const handleRightClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (shouldOpen && !shouldOpen()) {
        return;
      }
      const { pageX, pageY } = e;
      setOpenPosition({ x: pageX, y: pageY });
      setMenuPosition({ x: pageX, y: pageY });
      e.preventDefault();
      e.stopPropagation();
    },
    [shouldOpen]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (openPosition != null) {
        // Повторный клик закрывает меню (это сделает глобальный обработчик).
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      const x = rect.left + window.pageXOffset;
      const y = rect.bottom + window.pageYOffset;
      setOpenPosition({ x, y, aboveY: rect.top + window.pageYOffset });
      setMenuPosition({ x, y });
    },
    [openPosition]
  );

  useLayoutEffect(() => {
    if (openPosition == null) {
      return;
    }

    const adjustMenu = () => {
      const menuEl = document.querySelector<HTMLElement>(
        "#webamp-context-menu .context-menu"
      );
      if (!menuEl) {
        return;
      }

      const area = window.getContextMenuArea?.() ?? {
        left: 0,
        top: 0,
        right: document.documentElement.clientWidth,
        bottom: document.documentElement.clientHeight,
      };

      // Меню выше доступной области экрана (крупный масштаб интерфейса или
      // окно низко на экране) уменьшаем целиком, вместе с подменю: иначе его
      // низ уходит за край экрана (#60). offsetHeight не зависит от transform.
      const naturalHeight = menuEl.offsetHeight;
      const available = area.bottom - area.top;
      const scale =
        naturalHeight > available && available > 0
          ? available / naturalHeight
          : 1;
      menuEl.style.transformOrigin = "0 0";
      menuEl.style.transform = scale < 1 ? `scale(${scale})` : "";

      window.updateElectronWindowBounds?.();

      // Размеры с учётом уменьшения.
      const menuRect = menuEl.getBoundingClientRect();
      const { x: clickX, y: clickY } = openPosition;
      const nextX = placeMenu(clickX, menuRect.width, area.left, area.right);
      let nextY = placeMenu(clickY, menuRect.height, area.top, area.bottom);
      if (nextY !== clickY && openPosition.aboveY != null) {
        nextY = Math.max(area.top, openPosition.aboveY - menuRect.height);
      }

      setMenuPosition((prev) => {
        if (prev?.x === nextX && prev?.y === nextY) {
          return prev;
        }
        return { x: nextX, y: nextY };
      });

      if (nextX !== clickX || nextY !== clickY) {
        window.updateElectronWindowBounds?.();
      }
    };

    adjustMenu();
    requestAnimationFrame(() => {
      adjustMenu();
      requestAnimationFrame(adjustMenu);
    });
  }, [openPosition]);

  // Add click-away listeners when window is open
  useEffect(() => {
    if (openPosition == null) {
      return;
    }

    const handleMenuHover = () => {
      window.updateElectronWindowBounds?.();
    };

    const menuRoot = document.getElementById("webamp-context-menu");
    menuRoot?.addEventListener("mouseover", handleMenuHover);

    document.addEventListener("click", handleGlobalClick);
    document.body.addEventListener("contextmenu", closeMenu);

    return () => {
      menuRoot?.removeEventListener("mouseover", handleMenuHover);
      document.removeEventListener("click", handleGlobalClick);
      document.body.removeEventListener("contextmenu", closeMenu);
    };
  }, [openPosition, closeMenu, handleGlobalClick]);

  return (
    <div
      onContextMenu={handleRightClick}
      onClick={openOnClick ? handleClick : undefined}
      style={style ?? { width: "100%", height: "100%" }}
      {...passThroughProps}
    >
      <ContextMenu
        selected={openPosition != null}
        offsetTop={menuPosition?.y ?? openPosition?.y ?? 0}
        offsetLeft={menuPosition?.x ?? openPosition?.x ?? 0}
      >
        {renderContents()}
      </ContextMenu>
      {children}
    </div>
  );
}
