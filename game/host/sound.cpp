// Resolve the game's sound commands to files in the player's ROM. The server
// tracks cue timing without samples and tells us which players are still active.
#include "host.h"

// Commands as the SDK numbers them, with their arguments.
enum SoundCommand
{
    START_SEQUENCE = 0, // player, address of the sequence data, offset in it, address of the bank
    PREPARE_SEQUENCE = 2, // the same
    START_TIMERS = 0xc, // channels, captures, alarms: bit masks
    STOP_TIMERS = 0xd, // the same
    SET_UP_CHANNEL = 0xe, // channel | timer << 16, address, words | shift << 22 | volume << 24, loop start | pan << 16
    SET_UP_ALARM = 0x12, // alarm, first time, period (both in 64 cycles of the bus clock), id
    CHANNEL_VOLUME = 0x14, // channels, volume, shift
    CHANNEL_PAN = 0x15, // channels, pan
    INVALIDATE_SEQUENCES = 0x1e, // from, to: the game is about to reuse this memory
    INVALIDATE_BANKS = 0x1f,
    INVALIDATE_WAVES = 0x20,
};
// Our own, where an address became a file. An archive is 0 bgm, 1 se_btl, 2 se_norm.
#define HOST_START_STREAM 0x100 // channel, stream, side, first sample, timer, volume, shift, pan
#define HOST_UNLOAD 0x101 // archive, file, slot of the bank's wave archives, or -1: the file itself

struct Command { int id, arguments[4]; };

extern "C"
{
    /** Tells the server a command. Returns the players that still play, a bit each. */
    __attribute__((import_module("env"), import_name("host_sound"))) unsigned int host_sound(int id, const int* arguments);
    extern Command gSoundCommandPool_02112a60[256];
    extern char gMusicManager_02109bf4[], gSoundEffectManager_02108760[];
    extern char data_02110a4c[4][0x174]; // the stream players
}

// ---- which file is at an address

struct SoundFile { unsigned int offset, size, address, unknown_c; };
struct SoundFileTable { unsigned int header[2]; unsigned int count; SoundFile files[]; };
struct FileAt { int archive, file; unsigned int start; };

static bool findFile(unsigned int address, FileAt* found)
{
    const char* managers[] = { gMusicManager_02109bf4, gSoundEffectManager_02108760 };
    for (int i = 0; i < 2; i++)
    {
        const SoundFileTable* table = *(const SoundFileTable**)(managers[i] + 0x88);
        if (table == NULL) continue;
        for (unsigned int file = 0; file < table->count; file++)
        {
            const SoundFile& f = table->files[file];
            if (f.address == 0 || address < f.address || address >= f.address + f.size) continue;
            bool isBattle = i == 1 && *(const int*)(managers[1] + 0xb4) == 0x65;
            *found = { i == 0 ? 0 : isBattle ? 1 : 2, (int)file, f.address };
            return true;
        }
    }
    return false;
}

/** The files that were played lately and where they were: the game's own tables forget them before it says so. */
static struct Loaded { unsigned int address; int invalidatedBy, archive, file, slot; } loaded[128];
static unsigned int nextLoaded;

static void remember(const Loaded& entry)
{
    for (const Loaded& l : loaded)
        if (l.address == entry.address && l.invalidatedBy == entry.invalidatedBy && l.archive == entry.archive && l.file == entry.file) return;
    loaded[nextLoaded++ % 128] = entry;
}

static void unload(int command, unsigned int from, unsigned int to)
{
    for (Loaded& l : loaded)
    {
        if (l.address == 0 || l.invalidatedBy != command || l.address < from || l.address > to) continue;
        const int arguments[] = { l.archive, l.file, l.slot };
        host_sound(HOST_UNLOAD, arguments);
        l.address = 0;
    }
}

static void startSequence(int id, const int* arguments)
{
    FileAt sequence, bank;
    // (a file that is already gone: the game stops the player next)
    if (!findFile(arguments[1], &sequence) || !findFile(arguments[3], &bank)) return;
    remember({ sequence.start, INVALIDATE_SEQUENCES, sequence.archive, sequence.file, -1 });
    remember({ bank.start, INVALIDATE_BANKS, bank.archive, bank.file, -1 });
    for (int slot = 0; slot < 4; slot++)
    {
        unsigned int waves = *(const unsigned int*)(bank.start + 0x18 + slot * 8);
        if (waves != 0) remember({ waves, INVALIDATE_WAVES, bank.archive, bank.file, slot });
    }
    const int resolved[] = { arguments[0], sequence.archive, sequence.file, arguments[2], bank.file };
    host_sound(id, resolved);
}

// ---- streams: the game keeps filling a buffer that a channel plays in a loop

/** Channels that are set up, until they start. */
static struct Waiting { bool isWaiting; unsigned int address; int timer, volume, shift, pan; } waiting[16];

static void startStream(int channel)
{
    Waiting& w = waiting[channel];
    w.isWaiting = false;
    for (const char* player : data_02110a4c)
    {
        unsigned int buffer = *(const unsigned int*)(player + 0x12c);
        unsigned int size = *(const unsigned int*)(player + 0x130) / (unsigned char)(player[0x124] ? player[0x124] : 1);
        if (buffer == 0 || w.address < buffer || w.address >= buffer + *(const unsigned int*)(player + 0x130)) continue;
        // The game is ahead by the buffer it has filled (a byte per sample).
        int at = *(const int*)(player + 0x160) - (int)size;
        unsigned int side = (w.address - buffer) / *(const unsigned int*)(player + 0x28);
        const int arguments[] = { channel, *(const int*)(player + 0x144), (int)side, at < 0 ? 0 : at, w.timer, w.volume, w.shift, w.pan };
        host_sound(HOST_START_STREAM, arguments);
    }
}

/** The second processor's alarms: they tell the game when to fill the next part of a stream's buffer. */
static struct SoundAlarm { bool isOn; unsigned long long next; unsigned int first, period, id; } alarms[8];

void PassSoundAlarms()
{
    for (int i = 0; i < 8; i++)
        while (alarms[i].isOn && alarms[i].next <= gHost.clock)
        {
            Reply(SOUND, i | alarms[i].id << 8);
            alarms[i].next += alarms[i].period * 64ull;
            if (alarms[i].period == 0) alarms[i].isOn = false;
        }
}

// ---- the commands

static void run(int id, const int* a)
{
    switch (id)
    {
    case START_SEQUENCE:
    case PREPARE_SEQUENCE:
        startSequence(id, a);
        return;
    case SET_UP_CHANNEL:
        waiting[a[0] & 15] = { true, (unsigned int)a[1], (int)((unsigned int)a[0] >> 16), a[2] >> 24 & 0x7f, a[2] >> 22 & 3, a[3] >> 16 & 0x7f };
        return;
    case START_TIMERS:
        for (int i = 0; i < 16; i++)
            if (a[0] >> i & 1 && waiting[i].isWaiting) startStream(i);
        for (int i = 0; i < 8; i++)
            if (a[2] >> i & 1) alarms[i].isOn = true, alarms[i].next = gHost.clock + alarms[i].first * 64ull;
        return;
    case STOP_TIMERS:
        for (int i = 0; i < 8; i++)
            if (a[2] >> i & 1) alarms[i].isOn = false;
        break;
    case SET_UP_ALARM:
        alarms[a[0] & 7] = { false, 0, (unsigned int)a[1], (unsigned int)a[2], (unsigned int)a[3] & 0xff };
        return;
    case CHANNEL_VOLUME:
    case CHANNEL_PAN:
        for (int i = 0; i < 16; i++)
        {
            if (!(a[0] >> i & 1)) continue;
            if (id == CHANNEL_PAN) waiting[i].pan = a[1];
            else waiting[i].volume = a[1], waiting[i].shift = a[2];
        }
        break;
    case INVALIDATE_SEQUENCES:
    case INVALIDATE_BANKS:
    case INVALIDATE_WAVES:
        unload(id, a[0], a[1]);
        return;
    }
    host_sound(id, a);
}

// Keep the game's flush points. A prepared slot must not be released just
// because its player is absent from the mask before the batch runs.
static unsigned int pending, finished;

unsigned int CurrentSoundBatch() { return finished + (pending != 0); }
bool SoundBatchDone(unsigned int batch) { return finished - batch < 0x80000000u; }

extern "C" void FlushSoundCommands()
{
    int state = DisableIRQInterrupts();
    if (pending)
    {
        for (unsigned int i = 0; i < pending; i++)
        {
            const Command& command = gSoundCommandPool_02112a60[i];
            run(command.id, command.arguments);
        }
        pending = 0;
        finished++;
        gInput.soundPlayers = host_sound(-1, NULL);
    }
    SetIRQInterruptState(state);
}

extern "C" void QueueSoundCommand_020d217c(int id, int a, int b, int c, int d)
{
    int state = DisableIRQInterrupts();
    if (pending == 256) FlushSoundCommands();
    gSoundCommandPool_02112a60[pending++] = { id, { a, b, c, d } };
    SetIRQInterruptState(state);
}
