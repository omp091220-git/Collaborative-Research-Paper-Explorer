import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import collaborationsService from '../services/collaborations.service';
import directMessageService from '../services/directMessage.service';
import { useToast } from '../context/ToastContext';

function formatTimestamp(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function NotificationBell({ onNavigateToPaper }) {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterUnread, setFilterUnread] = useState(false);
  const [actingInviteId, setActingInviteId] = useState(null);
  const [handledInvites, setHandledInvites] = useState({});
  const dropdownRef = useRef(null);

  const fetchNotifications = useCallback(async (unreadOnly = filterUnread) => {
    setLoading(true);
    try {
      const res = await axios.get('/api/notifications', {
        params: { unread_only: unreadOnly ? 'true' : 'false', limit: 30 },
        withCredentials: true,
      });
      setNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unread_count || 0);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  }, [filterUnread]);

  // Real-time notification subscription via Server-Sent Events (SSE) (FR-19)
  useEffect(() => {
    let eventSource = null;
    let reconnectTimeout = null;

    const connectSSE = () => {
      try {
        eventSource = new EventSource('/api/notifications/stream', {
          withCredentials: true,
        });

        eventSource.addEventListener('notification', (e) => {
          try {
            const newNotif = JSON.parse(e.data);
            setNotifications((prev) => [
              newNotif,
              ...prev.filter((n) => n.id !== newNotif.id),
            ]);
            setUnreadCount((count) => count + 1);
          } catch (parseErr) {
            console.error('Failed to parse incoming SSE notification:', parseErr);
          }
        });

        eventSource.onerror = () => {
          if (eventSource) {
            eventSource.close();
            eventSource = null;
          }
          // Reconnect after delay
          reconnectTimeout = setTimeout(connectSSE, 5000);
        };
      } catch (err) {
        console.error('SSE initialization error:', err);
      }
    };

    connectSSE();

    // Secondary fallback periodic check
    const checkCount = () => {
      axios
        .get('/api/notifications/unread-count', { withCredentials: true })
        .then((res) => {
          setUnreadCount(res.data.unread_count || 0);
        })
        .catch(() => {});
    };

    checkCount();
    const interval = setInterval(checkCount, 30_000);

    return () => {
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (eventSource) eventSource.close();
      clearInterval(interval);
    };
  }, []);

  // Click outside listener to close dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggle = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      fetchNotifications();
    }
  };

  const handleFilterChange = (unreadOnly) => {
    setFilterUnread(unreadOnly);
    fetchNotifications(unreadOnly);
  };

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await axios.patch(`/api/notifications/${id}/read`, {}, { withCredentials: true });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await axios.patch('/api/notifications/read-all', {}, { withCredentials: true });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  const handleInvitationAction = async (item, action, e) => {
    e.stopPropagation();
    const invitationId =
      item.source_id || item.metadata?.invitation_id || item.data?.invitation_id;
    if (!invitationId || actingInviteId) return;

    setActingInviteId(invitationId);
    try {
      if (action === 'accept') {
        await collaborationsService.acceptInvitation(invitationId);
        setHandledInvites((prev) => ({ ...prev, [invitationId]: 'accepted' }));
        addToast({
          type: 'success',
          title: 'Invitation Accepted',
          message: 'You now have collaborative access to this paper.',
        });
      } else {
        await collaborationsService.declineInvitation(invitationId);
        setHandledInvites((prev) => ({ ...prev, [invitationId]: 'declined' }));
        addToast({
          type: 'info',
          title: 'Invitation Declined',
          message: 'The collaboration invitation was declined.',
        });
      }

      if (!item.is_read) {
        await handleMarkAsRead(item.id);
      }

      if (action === 'accept' && item.paper_id) {
        setIsOpen(false);
        navigate(`/papers/${item.paper_id}`);
      }
    } catch (err) {
      const msg = err.response?.data?.error || `Could not ${action} invitation.`;
      addToast({
        type: 'error',
        title: action === 'accept' ? 'Acceptance Failed' : 'Decline Failed',
        message: msg,
      });
    } finally {
      setActingInviteId(null);
    }
  };

  const handleChatRequestAction = async (item, action, e) => {
    e.stopPropagation();
    const requestId =
      item.source_id || item.metadata?.request_id || item.data?.request_id;
    if (!requestId || actingInviteId) return;

    setActingInviteId(requestId);
    try {
      if (action === 'accept') {
        const res = await directMessageService.acceptRequest(requestId);
        setHandledInvites((prev) => ({ ...prev, [requestId]: 'accepted' }));
        addToast({
          type: 'success',
          title: 'Chat Request Accepted',
          message: 'You can now chat directly.',
        });
        if (!item.is_read) {
          await handleMarkAsRead(item.id);
        }
        setIsOpen(false);
        const convId = res?.conversation?.id;
        navigate(convId ? `/messages?conversationId=${encodeURIComponent(convId)}` : '/messages');
      } else {
        await directMessageService.declineRequest(requestId);
        setHandledInvites((prev) => ({ ...prev, [requestId]: 'declined' }));
        addToast({
          type: 'info',
          title: 'Chat Request Declined',
          message: 'The chat request was declined.',
        });
        if (!item.is_read) {
          await handleMarkAsRead(item.id);
        }
      }
    } catch (err) {
      const msg = err.response?.data?.error || `Could not ${action} chat request.`;
      addToast({
        type: 'error',
        title: action === 'accept' ? 'Acceptance Failed' : 'Decline Failed',
        message: msg,
      });
    } finally {
      setActingInviteId(null);
    }
  };

  const handleNotificationClick = async (item) => {
    if (!item.is_read) {
      await handleMarkAsRead(item.id);
    }
    setIsOpen(false);
    if (item.type === 'COLLABORATION_INVITE') {
      navigate('/collaborations');
      return;
    }
    if (item.type === 'CHAT_REQUEST') {
      navigate('/messages');
      return;
    }
    if (item.type === 'CHAT_REQUEST_ACCEPTED') {
      const convId = item.metadata?.conversation_id || item.data?.conversation_id;
      navigate(convId ? `/messages?conversationId=${encodeURIComponent(convId)}` : '/messages');
      return;
    }
    if (onNavigateToPaper && item.paper_id) {
      onNavigateToPaper(item.paper_id);
    } else if (item.paper_id) {
      navigate(`/papers/${item.paper_id}`);
    }
  };

  const getTypeIcon = (type) => {
    switch (type) {
      case 'COLLABORATION_INVITE':
        return '🤝';
      case 'CHAT_REQUEST':
      case 'CHAT_REQUEST_ACCEPTED':
      case 'MENTION':
        return '💬';
      case 'PAPER_TAG_CHANGE':
        return '🏷️';
      case 'PAPER_NOTE_ADDED':
        return '📌';
      case 'PAPER_METADATA_UPDATE':
        return '📝';
      default:
        return '🔔';
    }
  };

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={handleToggle}
        className="relative p-2 text-theme-secondary hover:text-violet-400 bg-theme-elevated hover:bg-theme-card rounded-xl transition duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-violet-500/40"
        title="Notifications"
        aria-label="View notifications"
      >
        <span className="text-lg">🔔</span>
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-4 text-center border-2 border-[var(--bg-main)] animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-theme-card rounded-2xl shadow-2xl border border-theme-subtle z-50 overflow-hidden font-sans animate-scaleUp">
          {/* Header */}
          <div className="p-4 border-b border-theme-subtle flex items-center justify-between bg-theme-elevated">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-theme-main text-sm">Notifications</h3>
              {unreadCount > 0 && (
                <span className="bg-violet-500/15 text-violet-300 text-xs px-2 py-0.5 rounded-full font-medium">
                  {unreadCount} unread
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="text-xs text-violet-400 hover:text-violet-300 font-semibold cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Filter Bar */}
          <div className="flex border-b border-theme-subtle text-xs bg-theme-elevated/40">
            <button
              type="button"
              onClick={() => handleFilterChange(false)}
              className={`flex-1 py-2 text-center font-medium transition cursor-pointer ${
                !filterUnread
                  ? 'border-b-2 border-violet-500 text-violet-400 font-semibold bg-theme-card'
                  : 'text-theme-muted hover:text-theme-main'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange(true)}
              className={`flex-1 py-2 text-center font-medium transition cursor-pointer ${
                filterUnread
                  ? 'border-b-2 border-violet-500 text-violet-400 font-semibold bg-theme-card'
                  : 'text-theme-muted hover:text-theme-main'
              }`}
            >
              Unread only
            </button>
          </div>

          {/* List Content */}
          <div className="max-h-96 overflow-y-auto divide-y divide-[var(--border-subtle)]">
            {loading && notifications.length === 0 && (
              <div className="p-6 text-center text-theme-muted text-xs">
                Loading notifications…
              </div>
            )}

            {!loading && notifications.length === 0 && (
              <div className="p-8 text-center text-theme-muted text-xs space-y-1">
                <span className="text-2xl block mb-1">🎉</span>
                <p className="font-medium text-theme-main">All caught up!</p>
                <p>No {filterUnread ? 'unread ' : ''}notifications at this time.</p>
              </div>
            )}

            {notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleNotificationClick(item)}
                className={`p-3.5 flex items-start gap-3 transition cursor-pointer hover:bg-theme-elevated ${
                  !item.is_read ? 'bg-violet-500/10' : 'bg-transparent'
                }`}
              >
                <span className="text-lg shrink-0 mt-0.5">{getTypeIcon(item.type)}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p
                      className={`text-xs leading-snug line-clamp-1 ${
                        !item.is_read
                          ? 'font-bold text-theme-main'
                          : 'font-semibold text-theme-secondary'
                      }`}
                    >
                      {item.title}
                    </p>
                    <span className="text-[10px] text-theme-muted shrink-0">
                      {formatTimestamp(item.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-theme-secondary mt-1 line-clamp-2">
                    {item.message}
                  </p>
                  {item.paper_title && (
                    <span className="inline-block mt-1 text-[11px] font-medium text-violet-400 truncate max-w-full">
                      📄 {item.paper_title}
                    </span>
                  )}
                  {item.type === 'COLLABORATION_INVITE' && (() => {
                    const invitationId =
                      item.source_id || item.metadata?.invitation_id || item.data?.invitation_id;
                    const outcome = invitationId ? handledInvites[invitationId] : null;
                    if (outcome) {
                      return (
                        <p className="mt-2 text-[11px] font-semibold text-emerald-400">
                          {outcome === 'accepted' ? '✓ Invitation accepted' : 'Invitation declined'}
                        </p>
                      );
                    }
                    if (!invitationId) {
                      return (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            navigate('/collaborations');
                          }}
                          className="mt-2 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          Review Invitation
                        </button>
                      );
                    }
                    const busy = actingInviteId === invitationId;
                    return (
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleInvitationAction(item, 'accept', e)}
                          className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          {busy ? 'Working...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleInvitationAction(item, 'decline', e)}
                          className="px-2.5 py-1 rounded-lg bg-theme-elevated hover:bg-theme-card border border-theme-subtle text-theme-secondary hover:text-theme-main text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    );
                  })()}
                  {item.type === 'CHAT_REQUEST' && (() => {
                    const requestId =
                      item.source_id || item.metadata?.request_id || item.data?.request_id;
                    const outcome = requestId ? handledInvites[requestId] : null;
                    if (outcome) {
                      return (
                        <p className="mt-2 text-[11px] font-semibold text-emerald-400">
                          {outcome === 'accepted' ? '✓ Chat request accepted' : 'Chat request declined'}
                        </p>
                      );
                    }
                    if (!requestId) {
                      return (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(false);
                            navigate('/messages');
                          }}
                          className="mt-2 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition cursor-pointer"
                        >
                          Review Request
                        </button>
                      );
                    }
                    const busy = actingInviteId === requestId;
                    return (
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleChatRequestAction(item, 'accept', e)}
                          className="px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          {busy ? 'Working...' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={(e) => handleChatRequestAction(item, 'decline', e)}
                          className="px-2.5 py-1 rounded-lg bg-theme-elevated hover:bg-theme-card border border-theme-subtle text-theme-secondary hover:text-theme-main text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {!item.is_read && (
                  <button
                    type="button"
                    onClick={(e) => handleMarkAsRead(item.id, e)}
                    className="shrink-0 w-2.5 h-2.5 rounded-full bg-violet-500 hover:bg-violet-400 transition"
                    title="Mark as read"
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
