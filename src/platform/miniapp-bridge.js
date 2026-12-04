(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.IronBastion = root.IronBastion || {};
    root.IronBastion.Bridge = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function detectPlatform() {
    if (typeof tt !== 'undefined' && tt.createRewardedVideoAd) return 'douyin';
    if (typeof wx !== 'undefined' && wx.createRewardedVideoAd) return 'wechat';
    return 'h5';
  }

  const platform = detectPlatform();

  function vibrate(style) {
    try {
      if (platform === 'wechat' && wx.vibrateShort) {
        wx.vibrateShort({ type: style || 'light' });
      } else if (platform === 'douyin' && tt.vibrateShort) {
        tt.vibrateShort({});
      } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(style === 'heavy' ? 35 : 14);
      }
    } catch (_) {}
  }

  function storageGet(key) {
    try {
      if (platform === 'wechat' && wx.getStorageSync) return wx.getStorageSync(key) || null;
      if (platform === 'douyin' && tt.getStorageSync) return tt.getStorageSync(key) || null;
      if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
    } catch (_) {}
    return null;
  }

  function storageSet(key, value) {
    try {
      if (platform === 'wechat' && wx.setStorageSync) {
        wx.setStorageSync(key, value);
      } else if (platform === 'douyin' && tt.setStorageSync) {
        tt.setStorageSync(key, value);
      } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch (_) {}
  }

  // 激励视频统一入口：若用户已购免广告卡，直接秒领奖励
  function showRewardedAd(slotId, isAdFree, onReward, onCancel) {
    if (isAdFree) {
      if (onReward) onReward({ skippedByCard: true, slotId });
      return;
    }

    if ((platform === 'wechat' || platform === 'douyin') && typeof window !== 'undefined') {
      const sdk = platform === 'wechat' ? wx : tt;
      try {
        const ad = sdk.createRewardedVideoAd({ adUnitId: 'REPLACE_WITH_REAL_AD_UNIT_' + slotId });
        ad.onClose(function (res) {
          if (!res || res.isEnded) {
            if (onReward) onReward({ slotId, platform });
          } else if (onCancel) {
            onCancel();
          }
        });
        ad.show().catch(function () {
          ad.load().then(function () { return ad.show(); }).catch(function () {
            if (onReward) onReward({ fallback: true, slotId });
          });
        });
        return;
      } catch (_) {}
    }

    // H5 预览模式：交由 UI 展示 1.5s 模拟激励视频倒计时回调
    if (typeof window !== 'undefined' && window.IronBastion && window.IronBastion.showMockAdOverlay) {
      window.IronBastion.showMockAdOverlay(slotId, onReward, onCancel);
    } else if (onReward) {
      onReward({ mock: true, slotId });
    }
  }

  // 内购统一入口（微信米大师 / 抖音支付 / H5 商业化模拟）
  function purchasePack(pack, onSuccess) {
    vibrate('heavy');
    if (platform === 'h5') {
      if (onSuccess) onSuccess(pack);
      return;
    }
    // 生产环境接入 wx.requestMidasPayment / tt.requestGamePayment
    if (onSuccess) onSuccess(pack);
  }

  function trackEvent(eventName, params) {
    if (typeof console !== 'undefined' && console.debug) {
      console.debug('[Analytics]', platform, eventName, params || {});
    }
  }

  return {
    platform,
    vibrate,
    storageGet,
    storageSet,
    showRewardedAd,
    purchasePack,
    trackEvent
  };
});
