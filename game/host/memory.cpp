// The SDK's hand-written copies and fills. Sizes are in bytes.
#include "host.h"
#include "std_library_functions.h"

static inline void track(const void* src, void* dst, unsigned int size)
{
    unsigned int address = (unsigned int)dst;
    // Include scratch allocations below main RAM, but never the host stacks.
    if (size && ((address >= 0x01000000 && address < 0x02400000) ||
                 (address >= 0x05000000 && address < 0x07000000)))
        host_copy(src, dst, size);
}

#define COPY(name, size) extern "C" void name(const void* src, void* dst) { track(src, dst, size); __builtin_memcpy(dst, src, size); }
COPY(func_020ca50c, 32)
COPY(func_020ca528, 36)
COPY(func_020ca544, 48)
COPY(func_020ca568, 64)

static inline void fill16(unsigned short value, void* dst, unsigned int size)
{
    track(nullptr, dst, size & ~1);
    unsigned short* p = (unsigned short*)dst;
    for (size /= 2; size != 0; size--) *p++ = value;
}

static inline void fill32(unsigned int value, void* dst, unsigned int size)
{
    if ((int)size <= 0) return;
    if (!value && (unsigned int)dst >= 0x05000000 && (unsigned int)dst < 0x07000000)
        host_map_row(nullptr, dst, (size + 3) & ~3, 0);
    else track(nullptr, dst, (size + 3) & ~3);
    if (value == 0) { __builtin_memset(dst, 0, (size + 3) & ~3); return; }
    unsigned int* p = (unsigned int*)dst;
    for (size = (size + 3) / 4; size != 0; size--) *p++ = value;
}

// These copy forwards, a word at a time, so an overlapping copy repeats.
static inline void trackForward(const void* src, void* dst, unsigned int size, unsigned int width)
{
    const unsigned int distance = (unsigned int)dst - (unsigned int)src;
    if (!distance) return;
    // Each aligned run reads the same bytes as the first. For an unaligned
    // overlap, a word can straddle the previous write, so follow each load.
    unsigned int step = distance >= size ? size : distance % width ? width : distance;
    for (unsigned int i = 0; i < size; i += step)
        track((const char*)src + i, (char*)dst + i, size - i < step ? size - i : step);
}

// The game's C library copies forwards even when the buffers overlap.
// Track these here as well as the SDK copies so staging keeps the same source.
extern "C" void* memcpy(void* dst, const void* src, unsigned int size)
{
    trackForward(src, dst, size, 1);
    const char* from = (const char*)src;
    char* to = (char*)dst;
    for (unsigned int i = 0; i < size; i++) to[i] = from[i];
    return dst;
}

static inline void copy32(const void* src, void* dst, unsigned int size)
{
    if ((int)size <= 0) return;
    size = (size + 3) & ~3;
    trackForward(src, dst, size, 4);
    if ((unsigned int)dst <= (unsigned int)src || (unsigned int)src + size <= (unsigned int)dst)
    {
        __builtin_memmove(dst, src, size);
        return;
    }
    const unsigned int* from = (const unsigned int*)src;
    unsigned int* to = (unsigned int*)dst;
    for (size /= 4; size != 0; size--) *to++ = *from++;
}

extern "C" void func_020ca390(unsigned short value, void* dst, unsigned int size) { fill16(value, dst, size); }
extern "C" void Memcpy16Bit_020ca3b8(const void* src, void* dst, unsigned int size)
{
    trackForward(src, dst, (size + 1) & ~1, 2);
    const unsigned short* from = (const unsigned short*)src;
    unsigned short* to = (unsigned short*)dst;
    for (size = (size + 1) / 2; size != 0; size--) *to++ = *from++;
}
extern "C" void func_020ca3ec(unsigned int value, void* dst, unsigned int size) { fill32(value, dst, size); }
extern "C" void func_020ca408(const void* src, void* dst, unsigned int size) { copy32(src, dst, size); }
extern "C" void func_020ca458(unsigned int value, void* dst, unsigned int size) { fill32(value, dst, size); }
extern "C" void func_020ca4b4(const void* src, void* dst, unsigned int size) { copy32(src, dst, size); }
extern "C" void func_020ca7d0(void* dst) { track(nullptr, dst, 36); __builtin_memset(dst, 0, 36); }

extern "C" void VectorizedMemset(void* dst, int value, unsigned int size) { track(nullptr, dst, size); __builtin_memset(dst, value, size); }
extern "C" void VectorizedInvertedMemcpy(const void* src, void* dst, unsigned int size)
{
    if ((unsigned int)dst <= (unsigned int)src || (unsigned int)src + size <= (unsigned int)dst)
    {
        track(src, dst, size);
        __builtin_memmove(dst, src, size);
        return;
    }
    copy32(src, dst, size & ~3);
    trackForward((const char*)src + (size & ~3), (char*)dst + (size & ~3), size & 3, 1);
    for (unsigned int i = size & ~3; i < size; i++) ((char*)dst)[i] = ((const char*)src)[i];
}
extern "C" void FillMemory_02001b2c(void* dst, int value, unsigned int size) { track(nullptr, dst, size); __builtin_memset(dst, value, size); }

extern "C" unsigned int func_020ca7e0(unsigned int value, volatile unsigned int* where)
{
    unsigned int old = *where;
    *where = value;
    return old;
}

// Caches: there are none.
void InvalidateDataCache() {}
void CleanDataCache() {}
void CleanInvalidateDataCache() {}
extern "C" void InvalidateDataCacheRange(const void*, unsigned int) {}
void CleanCacheRange(const void*, unsigned int) {}
void CleanInvalidateCacheRange(const void*, unsigned int) {}
void DrainWriteBuffer() {}
void InvalidateInstructionCache() {}
void InvalidateInstructionCacheRange(const void*, unsigned int) {}
extern "C" unsigned int func_020c89e4(void) { return 0x027e0000; }
extern "C" void func_020c89c4(void) {}
extern "C" void func_020c89d4(void) {}
extern "C" void func_020c8a18(unsigned int, unsigned int) {}
extern "C" void func_020c8a2c(unsigned int) {}
extern "C" void func_020c8a34(unsigned int) {}

// The BIOS's memory calls.
extern "C" void CpuSet(const void* src, void* dst, unsigned int control)
{
    unsigned int count = control & 0x1fffff;
    if (control & (1 << 26))
        control & (1 << 24) ? fill32(*(const unsigned int*)src, dst, count * 4) : copy32(src, dst, count * 4);
    else if (control & (1 << 24)) fill16(*(const unsigned short*)src, dst, count * 2);
    else Memcpy16Bit_020ca3b8(src, dst, count * 2);
}

extern "C" void LZ77UnCompReadNormalWrite8bit(const unsigned char* src, unsigned char* dst)
{
    unsigned int left = *(const unsigned int*)src >> 8;
    host_lz(src, dst, left);
    src += 4;
    while (left != 0)
    {
        unsigned int flags = *src++;
        for (int i = 0; i < 8 && left != 0; i++, flags <<= 1)
        {
            if (!(flags & 0x80)) { *dst++ = *src++; left--; continue; }
            unsigned int length = (src[0] >> 4) + 3, distance = ((src[0] & 15) << 8 | src[1]) + 1;
            src += 2;
            if (length > left) length = left;
            for (left -= length; length != 0; length--, dst++) *dst = dst[-(int)distance];
        }
    }
}

/** What the original compiler turned "= {0}" into. */
extern "C" void* __clear(void* dst, unsigned int length) { track(nullptr, dst, length); return __builtin_memset(dst, 0, length); }
/** Destructors of global objects never run: the game doesn't end. */
extern "C" void __register_global_object(void*, void*, void*) {}

// ---- overlays

static int placeOf(int overlayId)
{
    return overlayId < 7 ? 0 : overlayId < 15 ? 1 : overlayId < 22 ? 2 : overlayId < 31 ? 3 : overlayId < 33 ? 4 : 5;
}
void OverlayLoaded(int overlayId)
{
    gHost.overlays[placeOf(overlayId)] = overlayId;
    host_module_loaded(overlayId);
}
/** Stops a call into an overlay that isn't there (tools/overlays.ts). */
extern "C" void NeedOverlay(int overlayId)
{
    if (gHost.overlays[placeOf(overlayId)] != overlayId) host_halt(0x1000 | overlayId);
}
