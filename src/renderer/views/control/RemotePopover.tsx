/**
 * renderer/views/control/RemotePopover -- TitleBar QR pairing popover for the LAN wireless phone remote (M18).
 * Layer: renderer/views/control  Rank: 5  (imports views/ui/*, model/data/remote, model/stores/control-store)
 * Invariant: Surfaces LAN URL, NIC interface picker, QR code, PIN, Regenerate PIN, and Revoke All in one click.
 */
import IconCopy from '@tabler/icons-react/icons/IconCopy';
import IconDeviceMobile from '@tabler/icons-react/icons/IconDeviceMobile';
import IconLogout from '@tabler/icons-react/icons/IconLogout';
import IconRefresh from '@tabler/icons-react/icons/IconRefresh';
import IconSettings from '@tabler/icons-react/icons/IconSettings';
import IconX from '@tabler/icons-react/icons/IconX';
import { useEffect, useMemo, useRef, useState } from 'react';
import { qrSvgToDataUrl } from '../../model/data/remote';
import { useControlStore } from '../../model/stores/control-store';
import { Badge, Button, IconButton, Select, Toggle } from '../ui';

export function RemotePopover() {
  const remote_status = useControlStore((s) => s.remoteStatus);
  const open = useControlStore((s) => s.remotePopoverOpen);
  const setRemotePopoverOpen = useControlStore((s) => s.setRemotePopoverOpen);
  const loadRemoteStatus = useControlStore((s) => s.loadRemoteStatus);
  const setRemoteEnabled = useControlStore((s) => s.setRemoteEnabled);
  const regenerateRemotePin = useControlStore((s) => s.regenerateRemotePin);
  const revokeRemoteSessions = useControlStore((s) => s.revokeRemoteSessions);
  const selectRemoteInterface = useControlStore((s) => s.selectRemoteInterface);
  const openSettingsModal = useControlStore((s) => s.openSettingsModal);

  const container_ref = useRef<HTMLDivElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    void loadRemoteStatus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setRemotePopoverOpen(false);
      }
    };
    const handlePointerDown = (event: MouseEvent): void => {
      const target = event.target as HTMLElement | null;
      if (!target) {
        return;
      }
      if (container_ref.current?.contains(target)) {
        return;
      }
      // Keep open when clicking inside Radix Select portal menus opened from the NIC picker.
      if (target.closest('[role="listbox"], [data-radix-popper-content-wrapper]')) {
        return;
      }
      setRemotePopoverOpen(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handlePointerDown);
    };
  }, [open, loadRemoteStatus, setRemotePopoverOpen]);

  const qr_data_url = useMemo(
    () => qrSvgToDataUrl(remote_status?.qrSvg ?? null),
    [remote_status?.qrSvg]
  );

  const interface_options = useMemo(
    () =>
      (remote_status?.interfaces ?? []).map((item) => ({
        value: item.address,
        label: `${item.name} (${item.address})`
      })),
    [remote_status?.interfaces]
  );

  const running = Boolean(remote_status?.running);
  const connected_count = remote_status?.connectedClients.length ?? 0;

  const handleCopyUrl = async (): Promise<void> => {
    if (!remote_status?.url) {
      return;
    }
    try {
      await navigator.clipboard.writeText(remote_status.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable in restricted environments.
    }
  };

  return (
    <div className="studio-remote-popover-anchor" ref={container_ref}>
      <Button
        size="sm"
        variant="secondary"
        className="studio-screen-toggle studio-remote-trigger"
        data-testid="remote-popover-trigger"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setRemotePopoverOpen(!open)}
      >
        <span className={running ? 'studio-live-dot studio-live-dot--on' : 'studio-live-dot'} />
        <IconDeviceMobile size={13} stroke={2} />
        <span>Remote</span>
        {running && connected_count > 0 && (
          <Badge tone="accent" className="studio-remote-count-badge">
            {connected_count}
          </Badge>
        )}
      </Button>

      {open && (
        <div
          className="studio-remote-popover"
          role="dialog"
          aria-label="Wireless Phone Remote"
          data-testid="remote-qr-popover"
        >
          <div className="studio-remote-popover-header">
            <div>
              <div className="studio-remote-popover-title">Wireless Phone Remote</div>
              <div className="studio-meta-label">Plaintext LAN · Trusted Wi-Fi / A/V VLAN only</div>
            </div>
            <div className="studio-remote-popover-header-actions">
              <Toggle
                ariaLabel="Toggle Wireless Remote Server"
                checked={Boolean(remote_status?.enabled)}
                onCheckedChange={(checked) => void setRemoteEnabled(checked)}
              />
              <IconButton
                icon={<IconX size={14} stroke={2} />}
                size="sm"
                variant="ghost"
                label="Close Remote Popover"
                onClick={() => setRemotePopoverOpen(false)}
              />
            </div>
          </div>

          {remote_status?.error && (
            <div className="studio-remote-error-banner" role="alert">
              {remote_status.error}
            </div>
          )}

          {running && remote_status ? (
            <div className="studio-remote-popover-body">
              {interface_options.length > 1 && remote_status.selectedAddress && (
                <div className="studio-remote-popover-field">
                  <span className="studio-remote-field-label">NETWORK INTERFACE</span>
                  <Select
                    ariaLabel="Remote Network Interface"
                    value={remote_status.selectedAddress}
                    options={interface_options}
                    onValueChange={(addr) => void selectRemoteInterface(addr)}
                  />
                </div>
              )}

              <div className="studio-remote-popover-qr-row">
                <div className="studio-remote-popover-info">
                  <div className="studio-remote-popover-field">
                    <span className="studio-remote-field-label">LAN REMOTE URL</span>
                    <div className="studio-remote-url-row">
                      <span className="studio-mono studio-remote-url-text">
                        {remote_status.url ?? `http://127.0.0.1:${remote_status.port}`}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void handleCopyUrl()}
                      >
                        <IconCopy size={12} stroke={2} />
                        {copied ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>

                  <div className="studio-remote-popover-field">
                    <span className="studio-remote-field-label">
                      {remote_status.pinLength}-DIGIT ACCESS PIN
                    </span>
                    <div className="studio-remote-pin-row">
                      <span
                        className="studio-mono studio-remote-pin-code"
                        data-testid="remote-popover-pin"
                      >
                        {remote_status.pin}
                      </span>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void regenerateRemotePin()}
                      >
                        <IconRefresh size={12} stroke={2} />
                        Regenerate
                      </Button>
                    </div>
                  </div>
                </div>

                {qr_data_url && (
                  <div className="studio-remote-qr-frame" data-testid="remote-popover-qr">
                    <img
                      src={qr_data_url}
                      alt="Scan to open Presenting Remote"
                      className="studio-remote-qr-img"
                    />
                    <span className="studio-remote-qr-caption">PIN required</span>
                  </div>
                )}
              </div>

              <div className="studio-remote-popover-footer">
                <span className="studio-meta-label">
                  {connected_count} connected · {remote_status.maxFailedAttempts} tries /{' '}
                  {remote_status.lockoutSeconds}s
                </span>
                <div className="studio-remote-popover-footer-actions">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void revokeRemoteSessions()}
                  >
                    <IconLogout size={13} stroke={2} />
                    Revoke all
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setRemotePopoverOpen(false);
                      openSettingsModal('remote');
                    }}
                  >
                    <IconSettings size={13} stroke={2} />
                    Settings
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="studio-remote-popover-off">
              <p className="studio-meta-label">
                Server is off. Toggle ON to control slides and show states from a phone on the same
                Wi-Fi network.
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setRemotePopoverOpen(false);
                  openSettingsModal('remote');
                }}
              >
                <IconSettings size={13} stroke={2} />
                Open Remote Settings…
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
