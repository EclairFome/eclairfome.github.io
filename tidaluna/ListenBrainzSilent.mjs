var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __commonJS = (cb, mod) => () => {
    try {
        return mod || cb((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
        throw mod = 0, e;
    }
};
var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
        for (let key of __getOwnPropNames(from)) {
            if (!__hasOwnProp.call(to, key) && key !== except) {
                __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
            }
        }
    }
    return to;
};
var __toESM = (mod, isNodeMode, target) => (
    target = mod != null ? __create(__getProtoOf(mod)) : {},
    __copyProps(isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target, mod)
);

var reqLib = __commonJS((_, mod) => {
    mod.exports = luna?.core?.modules?.["@luna/lib"];
    if (mod.exports === void 0) throw new Error("Cannot find module @luna/lib in luna.core.modules");
    luna.core.LunaPlugin.getByName("@luna/lib")?.addDependant(luna.core.LunaPlugin.getByName("ListenBrainzSilent"));
});
var reqCore = __commonJS((_, mod) => {
    mod.exports = luna?.core?.modules?.["@luna/core"];
    if (mod.exports === void 0) throw new Error("Cannot find module @luna/core in luna.core.modules");
    luna.core.LunaPlugin.getByName("@luna/core")?.addDependant(luna.core.LunaPlugin.getByName("ListenBrainzSilent"));
});
var reqUi = __commonJS((_, mod) => {
    mod.exports = luna?.core?.modules?.["@luna/ui"];
    if (mod.exports === void 0) throw new Error("Cannot find module @luna/ui in luna.core.modules");
    luna.core.LunaPlugin.getByName("@luna/ui")?.addDependant(luna.core.LunaPlugin.getByName("ListenBrainzSilent"));
});
var reqReact = __commonJS((_, mod) => {
    mod.exports = luna?.core?.modules?.react;
    if (mod.exports === void 0) throw new Error("Cannot find module react in luna.core.modules");
    luna.core.LunaPlugin.getByName("react")?.addDependant(luna.core.LunaPlugin.getByName("ListenBrainzSilent"));
});

var lib = __toESM(reqLib());
var core = __toESM(reqCore());
var ui = __toESM(reqUi());
var React = __toESM(reqReact());

export const { trace, errSignal } = core.Tracer("[ListenBrainz]");

const storage = await core.ReactiveStore.getPluginStorage("ListenBrainz", {
    domain: "https://api.listenbrainz.org",
    showErrorNotifications: false
});
if (storage.showErrorNotifications === void 0) {
    storage.showErrorNotifications = false;
}

export const Settings = () => {
    const [token, setToken] = React.default.useState(storage.userToken);
    const [domain, setDomain] = React.default.useState(storage.domain);
    const [showErrors, setShowErrors] = React.default.useState(!!storage.showErrorNotifications);

    React.default.useEffect(() => {
        errSignal._ = (token ?? "") === "" ? "User token not set." : undefined;
        errSignal._ = (domain ?? "") === "" ? "Domain not set." : undefined;
    }, [token, domain]);

    return React.default.createElement(
        ui.LunaSettings,
        null,
        React.default.createElement(ui.LunaSecureTextSetting, {
            title: "User token",
            desc: React.default.createElement(
                React.default.Fragment,
                null,
                "User token from ",
                React.default.createElement(
                    ui.LunaLink,
                    { fontWeight: "bold", href: `${domain?.replace("api.", "")}/settings` },
                    "listenbrainz.org/settings"
                )
            ),
            value: token,
            onChange: (e) => setToken((storage.userToken = e.target.value)),
            error: !token
        }),
        React.default.createElement(ui.LunaTextSetting, {
            title: "ListenBrainz Domain",
            desc: "Your instance of listenbrainz",
            value: domain,
            defaultValue: "https://api.listenbrainz.org",
            onChange: (e) => {
                if (e.target.value === "" || !e.target.value) setDomain("https://api.listenbrainz.org");
                else setDomain((storage.domain = e.target.value));
            },
            error: !domain
        }),
        React.default.createElement(ui.LunaSwitchSetting, {
            title: "Show Error Notifications",
            desc: "Show red popup toasts when ListenBrainz fails a network request (quietly retries in background when disabled)",
            checked: showErrors,
            onChange: (_, checked) => setShowErrors((storage.showErrorNotifications = checked))
        })
    );
};

function delUndefined(obj) {
    for (const key in obj) {
        if (obj[key] === void 0) delete obj[key];
    }
}

async function makeTrackPayload(mediaItem) {
    const album = await mediaItem.album();
    const trackPayload = {
        listened_at: Math.floor(Date.now() / 1000),
        track_metadata: {
            artist_name: (await mediaItem.artist())?.name,
            track_name: await mediaItem.title(),
            release_name: await album?.title(),
            additional_info: {
                recording_mbid: await mediaItem.brainzId(),
                isrc: await mediaItem.isrc(),
                tracknumber: mediaItem.trackNumber,
                music_service: "tidal.com",
                origin_url: mediaItem.url,
                duration: mediaItem.duration,
                media_player: "Tidal Desktop",
                submission_client: "TidaLuna Scrobbler"
            }
        }
    };
    delUndefined(trackPayload.track_metadata.additional_info);
    return trackPayload;
}

async function sendListenBrainzRequest(body) {
    if (!storage.userToken) throw new Error("User token not set");
    const url = `${storage.domain || "https://api.listenbrainz.org"}/1/submit-listens`;
    const reqInit = {
        headers: {
            "Content-type": "application/json",
            Accept: "application/json",
            Authorization: `Token ${storage.userToken}`
        },
        method: "POST",
        body: JSON.stringify(body)
    };

    try {
        const res = await fetch(url, reqInit);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res;
    } catch (firstErr) {
        await new Promise((r) => setTimeout(r, 2000));
        const res2 = await fetch(url, reqInit);
        if (!res2.ok) throw new Error(`HTTP ${res2.status}`);
        return res2;
    }
}

function handleRequestError(context, err) {
    if (storage.showErrorNotifications) {
        trace.msg.err.withContext(context)(err);
    } else {
        console.warn(`[ListenBrainz] ${context}`, err);
    }
}

export const unloads = new Set();

unloads.add(
    lib.MediaItem.onMediaTransition(unloads, async (mediaItem) => {
        try {
            const payload = await makeTrackPayload(mediaItem);
            delete payload.listened_at;
            await sendListenBrainzRequest({
                listen_type: "playing_now",
                payload: [payload]
            });
        } catch (err) {
            handleRequestError("Failed to update NowPlaying!", err);
        }
    })
);

unloads.add(
    lib.PlayState.onScrobble(unloads, async (mediaItem) => {
        try {
            const payload = await makeTrackPayload(mediaItem);
            await sendListenBrainzRequest({
                listen_type: "single",
                payload: [payload]
            });
        } catch (err) {
            handleRequestError("Failed to scrobble!", err);
        }
    })
);

