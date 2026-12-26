/**
 * What stands in for the DS: a clock that only runs while the game waits, the
 * interrupts that end a wait, and the calls out to the server (all of them
 * are listed here).
 */
#pragma once

#include "NitroSDK/ProcessorContext.h"
#include "NitroSDK/Interrupts.h"
#include "NitroSDK/IPC.h"

/** Cycles of the DS's 33.5 MHz bus clock; the game's timestamps count 64 of them. */
struct HostState
{
    unsigned long long clock;
    unsigned long long nextVBlank;
    int interruptState; // the I and F bits of the program status register
    int processorMode; // 0x12 while an interrupt handler runs
    unsigned int pendingReplies; // how many of replies[] are waiting
    struct Reply { unsigned int channel, argument, flag; } replies[64];
    unsigned int saveWrites; // goes up with every write to gSaveMemory
    bool isTouchSampled;
    int overlays[6]; // the overlay loaded last at each of the places they share
};
extern "C" HostState gHost;

/** What the server tells the game at the start of a frame. The layout is read by server/. */
struct HostInput
{
    unsigned long long bootTime; // local time at clock 0, in seconds since 1970
    unsigned int buttons; // as in 0x04000130, with X and Y as bits 10 and 11, and a 1 for each held one
    unsigned int isTouched, touchX, touchY; // in pixels of the lower screen
    unsigned int soundPlayers; // those whose sequence hasn't ended, a bit each
    unsigned int language; // firmware language at boot: 1 English, 2 French, 3 German, 4 Italian, 5 Spanish
    unsigned int advanceDialogue; // server-only, never supplies keys to choices or battles
};
extern "C" HostInput gInput;
void ReadInput();

#define CYCLES_PER_FRAME 560190

/** An overlay's code and data are in memory now. */
void OverlayLoaded(int overlayId);

/** One frame of geometry. Each header stores the operation and its argument count from bit 8. */
struct DrawList { unsigned int length, words[0x20000]; };
#define DRAW_FROM_MEMORY 0xf0 // our own command: a list at an address, of so many bytes
void DrawMaterial(unsigned int diffuse, unsigned int specular, unsigned int polygon,
    unsigned int texture, unsigned int palette);
void DrawFromMemory(const void* list, unsigned int length);
void DrawMessageGlyph(int x, int y, int z, unsigned int texture, unsigned int palette, int colour, int alpha, int top);
/** A complete list of packed operations from a model. */
extern "C" void SubmitDrawList(const unsigned int* words, unsigned int bytes);

/** The numbered lines to the ARM7. */
enum Channel { CLOCK = 5, TOUCH = 6, SOUND = 7, POWER = 8, MICROPHONE = 9, WIRELESS = 10, SAVE = 11, RESET = 12, CARTRIDGE_SLOT = 13, CARD = 14 };
/** An answer of the ARM7, for when the game next takes interrupts. */
void Reply(unsigned int channel, unsigned int argument);
/** Run pending sound commands in order before the game reuses their files. */
extern "C" void FlushSoundCommands();
unsigned int CurrentSoundBatch();
bool SoundBatchDone(unsigned int batch);
/** Sends the answers of the sound alarms that are due. */
void PassSoundAlarms();

/** The movie that plays, for the client to draw: its files for the two screens ("" for none), and its frame. */
struct Movie
{
    char upper[0x50], lower[0x50];
    int frame;
    int isTextLower; // which screen the subtitle is on
    int visibleCharacters;
    char text[0x200];
};
extern "C" Movie gMovie;

/** Hands the ARM7's waiting answers to the game, when it takes interrupts. */
void DeliverReplies();
/** Lets time pass in a busy loop. */
void PassTime(unsigned int cycles);

extern "C"
{
    /** Leaves this context's stack and carries on with another's: a new one, or where that one left. Returns when somebody switches back. */
    __attribute__((import_module("env"), import_name("host_switch"))) void host_switch(ProcessorContext* from, ProcessorContext* to, bool isNew);
    /** The game waits for the next frame. */
    __attribute__((import_module("env"), import_name("host_frame"))) void host_frame();
    /** Copies a piece of the cartridge. */
    __attribute__((import_module("env"), import_name("host_read_rom"))) void host_read_rom(unsigned int offset, void* dst, unsigned int length);
    /** Keep the source of unpacked assets and bulk transfers up to video memory.
     * A null source invalidates the destination after a fill. */
    __attribute__((import_module("env"), import_name("host_unpack"))) void host_unpack(unsigned int offset, void* dst, unsigned int length);
    __attribute__((import_module("env"), import_name("host_lz"))) void host_lz(const void* src, void* dst, unsigned int length);
    // The browser draws all three views of an inn guest into a private atlas.
    __attribute__((import_module("env"), import_name("host_guest"))) int host_guest(bool reset);
    // Window text uses consecutive tile numbers. Its frame repeats tile numbers.
    __attribute__((import_module("env"), import_name("host_tile_run"))) void host_tile_run(void* dst, unsigned int tiles, unsigned int first, bool consecutive);
    __attribute__((import_module("env"), import_name("host_canvas_palette"))) void host_canvas_palette(const void* src, int entry);
    __attribute__((import_module("env"), import_name("host_menu_ink"))) void host_menu_ink(const void* src, int entry);
    __attribute__((import_module("env"), import_name("host_sprite_text_palette"))) void host_sprite_text_palette(const void* src);
    __attribute__((import_module("env"), import_name("host_tint"))) void host_tint(const void* src, void* dst, unsigned int length, unsigned int tint, bool scale = false);
    __attribute__((import_module("env"), import_name("host_blit"))) void host_blit(const void* src, void* dst, unsigned int length, unsigned int palette);
    // A row of background tile IDs, or a repeated byte when src is null.
    __attribute__((import_module("env"), import_name("host_map_row"))) void host_map_row(const void* src, void* dst, unsigned int bytes, unsigned int firstTileOrFill);
    __attribute__((import_module("env"), import_name("host_copy"))) void host_copy(const void* src, void* dst, unsigned int length);
    /** Open Sellma's cached shop with this server week's stock. */
    __attribute__((import_module("env"), import_name("host_shop"))) void host_shop(void* block);
    __attribute__((import_module("env"), import_name("host_rect"))) void host_rect(const void* canvas, int colour, int left, int top, int right, int bottom, int textWindow);
    /** A text window stamps a glyph over 8x8 tiles. */
    __attribute__((import_module("env"), import_name("host_window_tile"))) void host_window_tile(const void* canvas, const void* tile, int x, int y, int textWindow);
    __attribute__((import_module("env"), import_name("host_letter"))) void host_letter(const void* canvas, const void* glyph, int x, int y, int colour, int font);
    /** A 16x16 message texture generated from one of the local fonts. */
    __attribute__((import_module("env"), import_name("host_small_glyph"))) void host_small_glyph(void* dst, const void* src);
    __attribute__((import_module("env"), import_name("host_small_letter"))) void host_small_letter(void* dst, const void* src, int x, int y);
    __attribute__((import_module("env"), import_name("host_glyph"))) void host_glyph(void* dst, const void* glyph, int font, int style);
    /** A module's code and data land in memory: the server puts its function pointers right. */
    __attribute__((import_module("env"), import_name("host_module_loaded"))) void host_module_loaded(int overlayId);
    /** Prints a line on the server, for debugging. */
    __attribute__((import_module("env"), import_name("host_log"))) void host_log(const char* text, int a = 0, int b = 0);
    /** The game stopped for good. */
    __attribute__((import_module("env"), import_name("host_halt"), noreturn)) void host_halt(int reason);

    /** The save chip's 64 KB. */
    extern unsigned char gSaveMemory[0x10000];
}

extern "C" __attribute__((import_module("env"), import_name("host_party"))) int host_party(void* records);
void ExchangePartyRecords(unsigned char* wireless);
void CaptureGuestProgress();
void UpdateParty();
