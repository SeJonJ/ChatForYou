/* global participants, userId, shareView */

async function mediaSnapshot(page) {
  return page.evaluate(async () => {
    if (typeof participants === 'undefined' || typeof userId === 'undefined') {
      return { participants: 0, remoteLive: 0, framesDecoded: 0, senderIsScreen: false };
    }
    let remoteLive = 0;
    let framesDecoded = 0;
    let senderIsScreen = false;
    for (const [id, participant] of Object.entries(participants)) {
      const connection = participant.rtcPeer?.peerConnection;
      if (id !== userId && participant.getVideoElement()?.srcObject?.getVideoTracks().some(track => track.readyState === 'live')) remoteLive++;
      if (connection) {
        const stats = await connection.getStats();
        for (const report of stats.values()) {
          if (id !== userId && report.type === 'inbound-rtp' && (report.kind === 'video' || report.mediaType === 'video') && !report.isRemote) framesDecoded += report.framesDecoded || 0;
        }
        if (typeof shareView !== 'undefined' && shareView) {
          senderIsScreen ||= connection.getSenders().some(sender => sender.track === shareView.getVideoTracks()[0]);
        }
      }
    }
    return { participants: Object.keys(participants).length, remoteLive, framesDecoded, senderIsScreen };
  });
}

module.exports = { mediaSnapshot };
