import clsx from "clsx";
import React from "react";

import { CLASSES } from "@excalidraw/common";

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

import { useTunnels } from "../context/tunnels";
import { useKeyboardInsets } from "../hooks/useKeyboardInsets";
import { keepFocusInTextEditor } from "../virtualKeyboard";
import { t } from "../i18n";
import { getScrollToContentState } from "../scene";
import { SCROLLBAR_WIDTH, SCROLLBAR_MARGIN } from "../scene/scrollbars";

import { ExitViewModeButton, MobileShapeActions, ZoomMenu } from "./Actions";
import { RegionPhoneItems } from "./regions/RegionItems";
import { MobileToolbar } from "./MobileToolbar";
import { FixedSideContainer } from "./FixedSideContainer";

import { Island } from "./Island";

import { PenModeButton } from "./PenModeButton";
import { ViewportStatusBadge } from "./ViewportStatusFrame/ViewportStatusFrame";

import type { ActionManager } from "../actions/manager";
import type { AppClassProperties, AppState, UIAppState } from "../types";
import type { JSX } from "react";

type MobileMenuProps = {
  appState: UIAppState;
  actionManager: ActionManager;
  renderJSONExportDialog: () => React.ReactNode;
  renderImageExportDialog: () => React.ReactNode;
  setAppState: React.Component<any, AppState>["setState"];
  elements: readonly NonDeletedExcalidrawElement[];
  onPenModeToggle: AppClassProperties["togglePenMode"];

  renderTopRightUI?: (
    isMobile: boolean,
    appState: UIAppState,
  ) => JSX.Element | null;
  renderTopLeftUI?: (
    isMobile: boolean,
    appState: UIAppState,
  ) => JSX.Element | null;
  renderSidebars: () => JSX.Element | null;
  renderWelcomeScreen: boolean;
  defaultUIEnabled: boolean;
  scrollBackToContentUIEnabled: boolean;
  zoomUIEnabled: boolean;
  touchActions: React.ReactNode;
  app: AppClassProperties;
};

export const MobileMenu = ({
  appState,
  elements,
  actionManager,
  setAppState,
  renderTopLeftUI,
  renderTopRightUI,
  renderSidebars,
  renderWelcomeScreen,
  defaultUIEnabled,
  scrollBackToContentUIEnabled,
  zoomUIEnabled,
  touchActions,
  app,
  onPenModeToggle,
}: MobileMenuProps) => {
  const {
    WelcomeScreenCenterTunnel,
    MainMenuTunnel,
    DefaultSidebarTriggerTunnel,
  } = useTunnels();
  const keyboardInsets = useKeyboardInsets();

  const renderAppTopBar = () => {
    if (appState.openDialog?.name === "elementLinkSelector") {
      return null;
    }

    // host UI renders alongside the editor's own controls, same as on desktop
    const topRightUI = (
      <div className="exc-region-top-right-content">
        <div className="exc-region-top-right-host-slot">
          {renderTopRightUI?.(true, appState)}
        </div>
        {/* host `<Region.Item>`s — expanded, no collapsing on phones */}
        <RegionPhoneItems area="top-right" />
        {!appState.viewModeEnabled && (
          <>
            {defaultUIEnabled && (
              <PenModeButton
                checked={appState.penMode}
                onChange={() => onPenModeToggle(null)}
                title={t("toolBar.penMode")}
                isMobile
                penDetected={appState.penDetected}
              />
            )}
            <DefaultSidebarTriggerTunnel.Out />
          </>
        )}
        {defaultUIEnabled &&
          appState.viewModeEnabled &&
          app.isInteractionEnabled() && (
            <ExitViewModeButton actionManager={actionManager} />
          )}
      </div>
    );

    const topLeftUI = (
      <div className="exc-region-top-left-content">
        <div className="exc-region-top-left-host-slot">
          {renderTopLeftUI?.(true, appState)}
        </div>
        <MainMenuTunnel.Out />
        {zoomUIEnabled && app.isNavigationEnabled() && (
          <div className={clsx(CLASSES.ZOOM_ACTIONS, "zoom-actions--mobile")}>
            <ZoomMenu actionManager={actionManager} />
          </div>
        )}
        <RegionPhoneItems area="top-left" />
      </div>
    );

    return (
      <div
        className="App-toolbar-content"
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
        }}
      >
        {topLeftUI}
        {topRightUI}
      </div>
    );
  };

  const renderToolbar = () => {
    return <MobileToolbar app={app} setAppState={setAppState} />;
  };

  const shouldRenderScrollBackToContent =
    scrollBackToContentUIEnabled && appState.scrolledOutside;
  const shouldRenderDefaultBottomBar =
    defaultUIEnabled && !appState.viewModeEnabled;
  const scrollBackToContentButton =
    shouldRenderScrollBackToContent &&
    !appState.openMenu &&
    !appState.openSidebar ? (
      <button
        type="button"
        className="scroll-back-to-content"
        onClick={() => {
          setAppState((appState) => ({
            ...getScrollToContentState(elements, appState),
          }));
        }}
      >
        {t("buttons.scrollBackToContent")}
      </button>
    ) : null;

  const viewportStatusLabel = app.props.viewportStatusFrame?.label;
  const viewportStatusBadge = viewportStatusLabel ? (
    <ViewportStatusBadge
      label={viewportStatusLabel}
      border={app.props.viewportStatusFrame?.border}
    />
  ) : null;

  return (
    <>
      {renderSidebars()}
      {/* welcome screen, bottom bar, and top bar all have the same z-index */}
      {/* ordered in this reverse order so that top bar is on top */}
      <div className="App-welcome-screen">
        {renderWelcomeScreen && <WelcomeScreenCenterTunnel.Out />}
      </div>

      {shouldRenderDefaultBottomBar && (
        <div
          className="App-bottom-bar"
          style={{
            // right above an open virtual keyboard, which covers the canvas'
            // scrollbar the margin is for
            bottom: keyboardInsets?.bottom,
            marginBottom: keyboardInsets?.bottom
              ? 4
              : SCROLLBAR_WIDTH + SCROLLBAR_MARGIN,
          }}
          // (popovers' events bubble here, too)
          onMouseDown={keepFocusInTextEditor}
          data-viewport-ui="bottom"
        >
          {(scrollBackToContentButton || touchActions) && (
            <div className="floating-status-stack">
              {scrollBackToContentButton}
              {touchActions}
            </div>
          )}

          <MobileShapeActions
            appState={appState}
            elementsMap={app.scene.getNonDeletedElementsMap()}
            renderAction={actionManager.renderAction}
            app={app}
            setAppState={setAppState}
          />

          <Island
            className="App-toolbar"
            // picking a tool finishes the text. Done on click rather than on
            // blur, as the toolbar moves away from under the finger when the
            // keyboard closes
            onClickCapture={app.text.submit}
          >
            {appState.openDialog?.name !== "elementLinkSelector" &&
              renderToolbar()}
          </Island>
        </div>
      )}

      {!shouldRenderDefaultBottomBar && scrollBackToContentButton && (
        <div className="floating-status-stack">{scrollBackToContentButton}</div>
      )}

      {viewportStatusBadge && (
        <div className="viewport-status-frame__badge-row">
          {viewportStatusBadge}
        </div>
      )}

      <FixedSideContainer
        side="top"
        className="App-top-bar"
        style={
          keyboardInsets?.top
            ? {
                top: `calc(var(--editor-container-padding) + ${keyboardInsets.top}px)`,
              }
            : undefined
        }
      >
        {renderAppTopBar()}
      </FixedSideContainer>
    </>
  );
};
