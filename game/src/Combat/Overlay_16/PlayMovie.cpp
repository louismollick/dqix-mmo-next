#include <globaldefs.h>
#include "Combat/Movie.h"
#include "GameState/GameState.h"
#include "Input/Input.h"
#include "NitroSDK/Timing.h"
#include "host.h"
#include "std_library_functions.h"

struct NitroVM;
void NitroVM_Initialize(NitroVM*);
int NitroVM_PrepareReadFileByPath(NitroVM*, char const*);
int NitroVM_ReadSync(NitroVM*, void*, int);
void NitroVM_FinishRead(NitroVM*);
struct MusicManager_0203aba8;
struct Struct_02000c9c_8;
struct SubtitleLine { int visibleCharacterCount; int isLower; int firstFrame; int endFrame; const char* text; };
extern "C"
{
    void WaitForVBlank_020c9820();
    void UpdateSound_020bbd9c(void);
    unsigned short ComputeCurrentKeys_ov016_0218ca70(void);
    void ClearSoundHandle_020bc078(int*);
    void RestoreInitialSoundHeapState_0203aa44(void*);
    int LoadSequence_0203aaf8(void*, void*, int*);
    void PlayStream_0203ad14(void*, int, void*, int);
    void PlaySequence_0203aba8(MusicManager_0203aba8*, void*, void*);
    void StopStream_0203ad88(void* manager, void* handle, int fadeDuration);
    void StopSequence_0203ac10(void* manager, void* handle, int fadeDuration);
    int func_0200fb08(Struct_02000c9c_8*);
    SubtitleLine* func_020e58dc(Struct_020e57e0* subtitles, int frame);
    int GetMessageWindow_020421a0();
    void func_02046608(void* window, int, const char* text, char* out, int width, int, unsigned char);
}
extern char gMusicManager_02109bf4;

Movie gMovie;

/** The start of a .mods file. */
struct MovieHeader { char magic[4]; short version[2]; int frameCount, width, height, framesPerSecond; };

static MovieHeader ReadHeader(const char* path)
{
    unsigned char file[0x48];
    MovieHeader header = {};
    NitroVM_Initialize((NitroVM*)file);
    if (NitroVM_PrepareReadFileByPath((NitroVM*)file, path))
    {
        NitroVM_ReadSync((NitroVM*)file, &header, sizeof(header));
        NitroVM_FinishRead((NitroVM*)file);
    }
    return header;
}

/** The buttons over the title's movie, on the lower screen: how wide they are depends on the language. */
static bool IsTitleButtonTouched()
{
    static const struct { short left, right, left2, right2; } places[] = {
        {0x4c, 0xbd, 0x67, 0x98}, {0x4c, 0xbd, 0x67, 0x98}, {0x4c, 0xbd, 0x5d, 0xa2},
        {0x42, 0xc7, 0x57, 0xa7}, {0x56, 0xb3, 0x67, 0x98}, {0x46, 0xc3, 0x5d, 0xa2},
    };
    int x, y;
    g_touchInput.RefreshState();
    g_touchInput.GetTouchPoint(&x, &y);
    if (g_touchInput.isRepeatValid_ == 0 || g_touchInput.currentReading_.isHeld == 0) return false;
    unsigned int language = func_0200fb08((Struct_02000c9c_8*)GameState::GetInstance());
    const auto& place = places[language < 6 ? language : 0];
    return (y >= 0x88 && y <= 0x97 && x >= place.left && x <= place.right) ||
        (y >= 0x98 && y <= 0xa9 && x >= place.left2 && x <= place.right2);
}

void PlayMovie(const char* upperPath, const char* lowerPath, const MovieEntry* entry, bool isTitle, Struct_020e57e0* subtitles)
{
    const unsigned short skipKeys = isTitle ? 0xc0b : 0x8; // A, B, X, Y and Start; or only Start
    MovieHeader header = ReadHeader(upperPath != 0 ? upperPath : lowerPath);
    int music = 0;
    bool isMusicStarted = entry->music < 0;
    unsigned short keys = ComputeCurrentKeys_ov016_0218ca70();

    ClearSoundHandle_020bc078(&music);
    if (!entry->isMusicStream)
    {
        RestoreInitialSoundHeapState_0203aa44(&gMusicManager_02109bf4);
        LoadSequence_0203aaf8(&gMusicManager_02109bf4, (void*)(int)entry->music, 0);
    }
    __builtin_strcpy(gMovie.upper, upperPath != 0 ? upperPath : "");
    __builtin_strcpy(gMovie.lower, lowerPath != 0 ? lowerPath : "");

    const SubtitleLine* shown = 0;
    int length = 0;
    int previousFrame = -1;
    unsigned long long start = GetCurrentTimestamp();
    for (;;)
    {
        unsigned long long microseconds = (GetCurrentTimestamp() - start) * 64000 / TIMER_TICKS_PER_MILLISECOND;
        gMovie.frame = (int)((microseconds * (unsigned int)header.framesPerSecond >> 24) / 1000000);
        if (gMovie.frame >= header.frameCount) break;
        if (!isMusicStarted && microseconds >= entry->musicDelay * 1000ull)
        {
            if (entry->isMusicStream) PlayStream_0203ad14(&gMusicManager_02109bf4, entry->music, 0, 0);
            else PlaySequence_0203aba8((MusicManager_0203aba8*)&gMusicManager_02109bf4, (void*)(int)entry->music, &music);
            isMusicStarted = true;
        }

        // The movie advances more slowly than the four-glyph reveal on each VBlank.
        const SubtitleLine* line = gMovie.frame == previousFrame ? shown : func_020e58dc(subtitles, gMovie.frame);
        previousFrame = gMovie.frame;
        if (line != shown)
        {
            shown = line;
            gMovie.text[0] = 0;
            if (line) func_02046608((void*)GetMessageWindow_020421a0(), 0xc, line->text, gMovie.text, 0xe3, 0, 1);
            gMovie.isTextLower = line && line->isLower;
            gMovie.visibleCharacters = 0;
            length = strlen(gMovie.text);
        }
        else if (gMovie.visibleCharacters < length)
        {
            // Escapes can use several bytes per glyph. Once all bytes are visible the cue is complete.
            int remaining = length - gMovie.visibleCharacters;
            gMovie.visibleCharacters += remaining < 4 ? remaining : 4;
        }

        UpdateSound_020bbd9c();
        WaitForVBlank_020c9820();
        unsigned short held = ComputeCurrentKeys_ov016_0218ca70();
        if ((held & ~keys & skipKeys) != 0 || (isTitle && IsTitleButtonTouched())) break;
        keys = held;
    }
    __builtin_memset(&gMovie, 0, sizeof(gMovie));
    if (entry->music >= 0)
    {
        if (entry->isMusicStream) StopStream_0203ad88(&gMusicManager_02109bf4, 0, 0);
        else StopSequence_0203ac10(&gMusicManager_02109bf4, &music, 0);
        UpdateSound_020bbd9c();
    }
}
