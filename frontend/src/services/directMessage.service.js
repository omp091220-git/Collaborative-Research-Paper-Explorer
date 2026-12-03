import api from './api';

export const directMessageService = {
  async getConnectionStatus(userId) {
    const { data } = await api.get(`/direct-messages/requests/status/${encodeURIComponent(userId)}`);
    return data;
  },

  async listRequests() {
    const { data } = await api.get('/direct-messages/requests');
    return data;
  },

  async sendRequest(recipientId, message = '') {
    const { data } = await api.post('/direct-messages/requests', {
      recipientId,
      message,
    });
    return data;
  },

  async acceptRequest(requestId) {
    const { data } = await api.post(
      `/direct-messages/requests/${encodeURIComponent(requestId)}/accept`
    );
    return data;
  },

  async declineRequest(requestId) {
    const { data } = await api.post(
      `/direct-messages/requests/${encodeURIComponent(requestId)}/decline`
    );
    return data;
  },
};

export default directMessageService;
