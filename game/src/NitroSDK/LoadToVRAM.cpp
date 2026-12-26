#include "NitroSDK/LoadToVRAM.h"
#include "NitroSDK/DMA.h"
#include "NitroSDK/BGBases.h"
#include "NitroSDK/VRAM.h"
#include <globaldefs.h>

struct ExtPaletteMappingData
{
    // sub BG: can only use {H} or none, so no need for map address
    int subBGExtPaletteBanks_240_;
    // main obj: can use either {F} or {G}, each 2x large enough
    unsigned int mainObjExtPaletteMapAddress_244_;
    int mainObjExtPaletteBanks_248_;
    // main BG: can use subsets of {E, F, G}, max 32k usage.
    // if only {G} is mapped, we want to treat this as the 'second half'
    // (presumably so we can add/remove {F} seamlessly) so the start of G
    // is counted as offset 16384 - this is the first variable below
    unsigned int mainBGExtPaletteInitialOffset_24c_;
    unsigned int mainBGExtPaletteMapAddress_250_;
    int mainBGExtPaletteBanks_254_;
    // sub OBJ: can only use {I} or none, so no need for map address
    int subObjExtPaletteBanks_258_;
} extern data_02111240;

struct TextureMappingData
{
    int clearTextureBanks_25c_;
    // as texture image can use any of banks {A, B, C, D}
    // it's possible to end up spread over two different blocks
    unsigned int textureImageFirstMapAddress_260_;
    unsigned int texturePaletteMapAddress_264_;
    int texturePaletteBanks_268_;
    unsigned int clearTextureMapAddress_26c_;
    int textureImageBanks_270_;
    unsigned int textureImageSecondMapAddress_274_;
    unsigned int textureImageFirstMapRegionSize_278_;
} extern data_0211125c;

// Address lookup table for texture palette memory mapping using
// banks E, F, G. The bitmasks for these are 0, 0x10, 0x20, ..., 0x70
// so index into the table with (banks >> 4)
extern const unsigned short data_020ed658[8];

// Holds triples (first block start, second block start, first block size)
// for texture image memory mapping using banks A-D.
// All quantities are right shifted by 12 so that they fit into u16s
extern const unsigned short data_020ed668[48];

extern "C"
{
    // inverted memcpy via u16s
    void Memcpy16Bit_020ca3b8(const void* src, void* dst, unsigned len);
    // inverted memcpy via u32s
    void func_020ca408(const void* src, void* dst, unsigned len);
}

// CPU copies round up. DMA copies truncate to whole units and leave the
// transfer in the channel registers. Preserve the SDK's size thresholds.
static void copy16(const void* data, unsigned int dst, unsigned int length)
{
    if (data_020f2270 != -1 && length > 28)
        DMAMemcpySynchronous16Bit(data_020f2270, (unsigned int)data, dst, length);
    else
        Memcpy16Bit_020ca3b8(data, (void*)dst, length);
}

static void copy32(const void* data, unsigned int dst, unsigned int length)
{
    if (data_020f2270 != -1 && length > 48)
        DMAMemcpySynchronous(data_020f2270, (unsigned int)data, dst, length);
    else
        func_020ca408(data, (void*)dst, length);
}

// Texture and extended palette transfers used the asynchronous API with
// no callback. The channel reset before each nonempty transfer still matters.
static void upload(const void* data, unsigned int dst, unsigned int length)
{
    int channel = data_020f2270;
    if (channel == -1)
        func_020ca408(data, (void*)dst, length);
    else
    {
        if (length) AwaitDMACompletion(channel);
        DMAMemcpySynchronous(channel, (unsigned int)data, dst, length);
    }
}

void LoadToMainBGStandardPalette(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, 0x05000000 + offset, length);
}

void LoadToSubBGStandardPalette(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, 0x05000400 + offset, length);
}

void LoadToMainObjStandardPalette(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, 0x05000200 + offset, length);
}

void LoadToSubObjStandardPalette(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, 0x05000600 + offset, length);
}

void LoadToMainOAM(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, 0x07000000 + offset, length);
}

void LoadToSubOAM(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, 0x07000400 + offset, length);
}

void LoadToMainObjVRAM(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, 0x06400000 + offset, length);
}

void LoadToSubObjVRAM(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, 0x06600000 + offset, length);
}

void LoadToMainBG0ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetMainBG0ScreenBase() + offset, length);
}

void LoadToSubBG0ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetSubBG0ScreenBase() + offset, length);
}

void LoadToMainBG1ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetMainBG1ScreenBase() + offset, length);
}

void LoadToSubBG1ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetSubBG1ScreenBase() + offset, length);
}

void LoadToMainBG2ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetMainBG2ScreenBase() + offset, length);
}

void LoadToSubBG2ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetSubBG2ScreenBase() + offset, length);
}

void LoadToMainBG3ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetMainBG3ScreenBase() + offset, length);
}

void LoadToSubBG3ScreenData(const void* data, unsigned int offset, unsigned int length)
{
    copy16(data, GetSubBG3ScreenBase() + offset, length);
}

void LoadToMainBG0CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetMainBG0CharacterBase() + offset, length);
}

void LoadToSubBG0CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetSubBG0CharacterBase() + offset, length);
}

void LoadToMainBG1CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetMainBG1CharacterBase() + offset, length);
}

void LoadToSubBG1CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetSubBG1CharacterBase() + offset, length);
}

void LoadToMainBG2CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetMainBG2CharacterBase() + offset, length);
}

void LoadToSubBG2CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetSubBG2CharacterBase() + offset, length);
}

void LoadToMainBG3CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetMainBG3CharacterBase() + offset, length);
}

void LoadToSubBG3CharacterData(const void* data, unsigned int offset, unsigned int length)
{
    copy32(data, GetSubBG3CharacterBase() + offset, length);
}

void MemoryMapMainBGExtendedPalette()
{
    data_02111240.mainBGExtPaletteBanks_254_ = ReleaseMainBGExtendedPaletteVRAMBanks();
    switch (data_02111240.mainBGExtPaletteBanks_254_)
    {
    case VRAM_BANK_E:
        data_02111240.mainBGExtPaletteMapAddress_250_ = 0x06880000;
        data_02111240.mainBGExtPaletteInitialOffset_24c_ = 0;
        break;
    case VRAM_BANK_G:
        data_02111240.mainBGExtPaletteMapAddress_250_ = 0x06894000;
        data_02111240.mainBGExtPaletteInitialOffset_24c_ = 16 * 1024;
        break;
    case VRAM_BANK_F | VRAM_BANK_G:
    case VRAM_BANK_F:
        data_02111240.mainBGExtPaletteMapAddress_250_ = 0x06890000;
        data_02111240.mainBGExtPaletteInitialOffset_24c_ = 0;
        break;
    case 0:
        break;
    }
}

void LoadToMainBGExtendedPalette(const void* data, unsigned int offset, unsigned int length)
{
    unsigned int dest = data_02111240.mainBGExtPaletteMapAddress_250_ + offset - data_02111240.mainBGExtPaletteInitialOffset_24c_;
    upload(data, dest, length);
}

void MemoryUnmapMainBGExtendedPalette()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);

    MapVRAMBanksToMainBGExtendedPalette(data_02111240.mainBGExtPaletteBanks_254_);
    data_02111240.mainBGExtPaletteBanks_254_ = 0;
    data_02111240.mainBGExtPaletteMapAddress_250_ = 0;
    data_02111240.mainBGExtPaletteInitialOffset_24c_ = 0;
}

void MemoryMapMainObjExtendedPalette()
{
    data_02111240.mainObjExtPaletteBanks_248_ = ReleaseMainObjExtendedPaletteVRAMBanks();
    switch (data_02111240.mainObjExtPaletteBanks_248_)
    {
    case 0:
        break;
    case VRAM_BANK_F:
        data_02111240.mainObjExtPaletteMapAddress_244_ = 0x06890000;
        break;
    case VRAM_BANK_G:
        data_02111240.mainObjExtPaletteMapAddress_244_ = 0x06894000;
        break;
    }
}

void LoadToMainObjExtendedPalette(const void* data, unsigned int offset, unsigned int length)
{
    unsigned int dest = data_02111240.mainObjExtPaletteMapAddress_244_ + offset;
    upload(data, dest, length);
}

void MemoryUnmapMainObjExtendedPalette()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);

    MapVRAMBanksToMainObjExtendedPalette(data_02111240.mainObjExtPaletteBanks_248_);
    data_02111240.mainObjExtPaletteBanks_248_ = 0;
    data_02111240.mainObjExtPaletteMapAddress_244_ = 0;
}

void MemoryMapSubBGExtendedPalette()
{
    data_02111240.subBGExtPaletteBanks_240_ = ReleaseSubBGExtendedPaletteVRAMBanks();
}

void LoadToSubBGExtendedPalette(const void* data, unsigned int offset, unsigned int length)
{
    upload(data, 0x06898000 + offset, length);
}

void MemoryUnmapSubBGExtendedPalette()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);
    
    MapVRAMBanksToSubBGExtendedPalette(data_02111240.subBGExtPaletteBanks_240_);
    data_02111240.subBGExtPaletteBanks_240_ = 0;
}

void MemoryMapSubObjExtendedPalette()
{
    data_02111240.subObjExtPaletteBanks_258_ = ReleaseSubObjExtendedPaletteVRAMBanks();
}

void LoadToSubObjExtendedPalette(const void* data, unsigned int offset, unsigned int length)
{
    upload(data, 0x068a0000 + offset, length);
}

void MemoryUnmapSubObjExtendedPalette()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);

    MapVRAMBanksToSubObjExtendedPalette(data_02111240.subObjExtPaletteBanks_258_);
    data_02111240.subObjExtPaletteBanks_258_ = 0;
}

void MemoryMapTextureImage()
{
    int banks = ReleaseTextureImageVRAMBanks();
    data_0211125c.textureImageBanks_270_ = banks;

    struct LookupEntry {
        unsigned short entry;
        unsigned short pad[2];
    };

    const LookupEntry* firstBlockLookup =  (const LookupEntry*)&data_020ed668[0];
    const LookupEntry* secondBlockLookup = (const LookupEntry*)&data_020ed668[1];
    const LookupEntry* thirdBlockLookup =  (const LookupEntry*)&data_020ed668[2];

    data_0211125c.textureImageFirstMapAddress_260_ = firstBlockLookup[banks].entry << 12;
    data_0211125c.textureImageSecondMapAddress_274_ = secondBlockLookup[banks].entry << 12;
    data_0211125c.textureImageFirstMapRegionSize_278_ = thirdBlockLookup[banks].entry << 12;
}

extern "C" __attribute__((import_module("env"), import_name("host_texture")))
void host_texture(const void* src, unsigned dst, unsigned length);
unsigned RecordWordDMA(int channel, unsigned src, unsigned dst, unsigned length);

// Retain transfer ordering and channel state. Record the source while
// staging still owns it, without filling a second copy of the texture.
static void texture(const void* src, unsigned dst, unsigned length, bool split = false)
{
    int channel = data_020f2270;
    if (channel == -1 || (split && length <= 48))
        length = (length + 3) & ~3;
    else
    {
        if (!split && length) AwaitDMACompletion(channel);
        length = RecordWordDMA(channel, (unsigned)src, dst, length);
    }
    if (length) host_texture(src, dst, length);
}

void LoadToTextureImage(const void* data, unsigned int offset, unsigned int length)
{
    unsigned int secondBlockStart = data_0211125c.textureImageSecondMapAddress_274_;
    unsigned int firstBlockWriteAddr;
    
    // only one region is memory mapped, so only do one write
    if (secondBlockStart == 0)
        firstBlockWriteAddr = data_0211125c.textureImageFirstMapAddress_260_ + offset;
    // the desired write fits entirely into the first mapped block
    else if (offset + length < data_0211125c.textureImageFirstMapRegionSize_278_)
        firstBlockWriteAddr = data_0211125c.textureImageFirstMapAddress_260_ + offset;
    // desired write fits entirely into second mapped block
    else if (offset >= data_0211125c.textureImageFirstMapRegionSize_278_)
        firstBlockWriteAddr = secondBlockStart + offset - data_0211125c.textureImageFirstMapRegionSize_278_;
    else // desired write spans both mapped blocks
    {
        firstBlockWriteAddr = data_0211125c.textureImageFirstMapAddress_260_ + offset;
        unsigned int firstWriteSize = data_0211125c.textureImageFirstMapRegionSize_278_ - offset;
        
        texture(data, firstBlockWriteAddr, firstWriteSize, true);
        texture((const char*)data + firstWriteSize, secondBlockStart, length - firstWriteSize);
        return;
    }

    texture(data, firstBlockWriteAddr, length);
}

void MemoryUnmapTextureImage()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);
    MapVRAMBanksToTextureImage(data_0211125c.textureImageBanks_270_);
    data_0211125c.textureImageFirstMapRegionSize_278_ = 0;
    data_0211125c.textureImageSecondMapAddress_274_ = 0;
    data_0211125c.textureImageFirstMapAddress_260_ = 0;
    data_0211125c.textureImageBanks_270_ = 0;
}

void MemoryMapTexturePalette()
{
    int banks = ReleaseTexturePaletteVRAMBanks();
    data_0211125c.texturePaletteBanks_268_ = banks;
    data_0211125c.texturePaletteMapAddress_264_ = data_020ed658[banks >> 4] << 12;
}

void LoadToTexturePalette(const void* data, unsigned int offset, unsigned int length)
{
    unsigned int writeAddr = data_0211125c.texturePaletteMapAddress_264_ + offset;
    texture(data, writeAddr, length);
}

void MemoryUnmapTexturePalette()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);
    MapVRAMBanksToTexturePalette(data_0211125c.texturePaletteBanks_268_);
    data_0211125c.texturePaletteBanks_268_ = 0;
    data_0211125c.texturePaletteMapAddress_264_ = 0;
}

void MemoryMapClearTexture()
{
    int banks = ReleaseClearTextureVRAMBanks();
    data_0211125c.clearTextureBanks_25c_ = banks;
    switch (banks)
    {
    case VRAM_BANK_B:
    case VRAM_BANK_A | VRAM_BANK_B:
        data_0211125c.clearTextureMapAddress_26c_ = 0x06800000;
        break;
    case VRAM_BANK_D:
    case VRAM_BANK_C | VRAM_BANK_D:
        data_0211125c.clearTextureMapAddress_26c_ = 0x06840000;
        break;
    case VRAM_BANK_A:
        data_0211125c.clearTextureMapAddress_26c_ = 0x067e0000;
        break;
    case VRAM_BANK_C:
        data_0211125c.clearTextureMapAddress_26c_ = 0x06820000;
        break;
    }
}

void LoadClearImage(const void* data, unsigned int length)
{
    unsigned int writeAddr = data_0211125c.clearTextureMapAddress_26c_;
    texture(data, writeAddr, length);
}

void LoadClearDepthBuffer(const void* data, unsigned int length)
{
    unsigned int writeAddr = data_0211125c.clearTextureMapAddress_26c_ + 0x20000;
    texture(data, writeAddr, length);
}

void MemoryUnmapClearTexture()
{
    if (data_020f2270 != -1)
        AwaitDMACompletion(data_020f2270);

    MapVRAMBanksToClearTextures(data_0211125c.clearTextureBanks_25c_);
    data_0211125c.clearTextureBanks_25c_ = 0;
    data_0211125c.clearTextureMapAddress_26c_ = 0;
}
