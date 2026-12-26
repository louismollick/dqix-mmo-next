// The server keeps the matrices and visibility tests used by the game.
// The browser draws each completed frame using the player's local assets.
#include "Graphics/Draw.h"
#include "host.h"
#include "Graphics/Model3D.h"
#include "Graphics/Vector.h"
#include "NitroSDK/Graphics3D/Internal.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "Graphics/SPRSprite.h"

DrawList gDrawLists[2];
extern "C" { DrawList* gDrawing = &gDrawLists[0]; DrawList* gDrawn = &gDrawLists[1]; unsigned int gDrawnCount; }

// Only the field Hero's commands, including attached equipment and the shadow.
// A frame may have no Hero at all. Keep the range with its own draw buffer.
struct HeroSpan
{
    unsigned int begin, end;
    const Nitro3DModel *body, *cloth;
    const void *clip, *second;
    int time, otherTime, weight;
    unsigned int transformCount, transforms[32];
};
static HeroSpan heroSpans[2];
static HeroSpan* hero;
// Points into the current frame only. Every exported Hero is self-contained.
static const unsigned* lighting;
static const Nitro3DRenderContext* bodyContext;

extern "C" void BeginHero(Nitro3DRenderContext* body, Model3D* cloth)
{
    hero = &heroSpans[gDrawing - gDrawLists];
    *hero = {gDrawing->length};
    bodyContext = body;
    hero->cloth = cloth ? cloth->renderContext_.model : nullptr;
}

// Object3D::Draw applies animations just before submitting its transform.
// Reading the tracks at BeginHero would capture the previous clock.
static void captureMotion()
{
    const auto* first = bodyContext->jointAnimations;
    if (!first || (first->pNext && first->pNext->pNext)) return;
    hero->body = bodyContext->model;
    hero->clip = first->pRawData;
    hero->time = first->time;
    if (const auto* second = first->pNext)
    {
        hero->second = second->pRawData;
        hero->otherTime = second->time;
        hero->weight = second->weight;
    }
}

extern "C" void EndHero(bool drawn)
{
    if (drawn) hero->end = gDrawing->length;
    hero = nullptr;
}

extern "C" const HeroSpan* DrawnHero() { return &heroSpans[gDrawn - gDrawLists]; }
extern "C" const HeroSpan* DrawnHeroState() { return DrawnHero(); }

/** Parameter count, or -1 for an unknown command. */
static int wordsOf(int command)
{
    switch (command)
    {
    case 0x11: case 0x15: case 0x41: return 0;
    case 0x16: case 0x18: return 16;
    case 0x17: case 0x19: return 12;
    case 0x1a: return 9;
    case 0x1b: case 0x1c: case 0x70: return 3;
    case 0x23: case 0x71: return 2;
    case 0x34: return 32;
    case 0x10: case 0x12 ... 0x14: case 0x20 ... 0x22: case 0x24 ... 0x2b: case 0x30 ... 0x33:
    case 0x40: case 0x50: case 0x60: case 0x72: return 1;
    default: return -1;
    }
}

// ---- matrices: rows of 4, 12 bits after the point

struct Matrix { int m[16]; };
static const Matrix IDENTITY = {{ 0x1000, 0, 0, 0, 0, 0x1000, 0, 0, 0, 0, 0x1000, 0, 0, 0, 0, 0x1000 }};

static struct
{
    int mode;
    unsigned int seedFlags;
    bool visible;
    Matrix projection, position, direction;
    Matrix savedProjection, savedPosition[32], savedDirection[32];
    int projectionLevel, positionLevel;
} geometry;

/** to = by * to, as the chip multiplies: the new matrix acts first. */
static void multiply(Matrix& to, const Matrix& by)
{
    Matrix old = to;
    for (int row = 0; row < 4; row++)
        for (int column = 0; column < 4; column++)
        {
            long long sum = 0;
            for (int i = 0; i < 4; i++) sum += (long long)by.m[row * 4 + i] * old.m[i * 4 + column];
            to.m[row * 4 + column] = sum >> 12;
        }
}

/** The matrix a command's words are. */
static Matrix matrixOf(int command, const int* words)
{
    Matrix out = IDENTITY;
    int columns = command == 0x16 || command == 0x18 ? 4 : 3;
    int rows = command == 0x1a ? 3 : 4;
    for (int row = 0; row < rows; row++)
        for (int column = 0; column < columns; column++) out.m[row * 4 + column] = words[row * columns + column];
    return out;
}

static void load(const Matrix& matrix)
{
    if (geometry.mode == 0) geometry.projection = matrix;
    else
    {
        geometry.position = matrix;
        if (geometry.mode == 2) geometry.direction = matrix;
    }
}

static void apply(const Matrix& matrix)
{
    if (geometry.mode == 0) multiply(geometry.projection, matrix);
    else
    {
        multiply(geometry.position, matrix);
        if (geometry.mode == 2) multiply(geometry.direction, matrix);
    }
}

static Matrix clipMatrix()
{
    Matrix clip = geometry.projection;
    multiply(clip, geometry.position);
    return clip;
}

/** Whether any of a box is in view. The client's picture is wider than the DS's, so left and right count for more. */
static bool isBoxInView(const int* words)
{
    Matrix clip = clipMatrix();
    int box[6];
    for (int i = 0; i < 6; i++) box[i] = (short)(words[i / 2] >> (i % 2 * 16));
    int outside = 0x3f;
    for (int corner = 0; outside && corner < 8; corner++)
    {
        long long at[4];
        for (int i = 0; i < 4; i++)
        {
            at[i] = clip.m[12 + i];
            for (int axis = 0; axis < 3; axis++)
                at[i] += (long long)(box[axis] + (corner >> axis & 1 ? box[3 + axis] : 0)) * clip.m[axis * 4 + i] >> 12;
        }
        long long side = at[3] * 2;
        outside &= (at[0] < -side) | (at[0] > side) << 1 | (at[1] < -at[3]) << 2 | (at[1] > at[3]) << 3 | (at[2] < -at[3]) << 4 | (at[2] > at[3]) << 5;
    }
    return outside == 0;
}

extern "C" void runMatrixCommand(int command, const int* words)
{
    // Texture transforms are consumed only by the browser.
    if (geometry.mode == 3 && command != 0x10) return;
    switch (command)
    {
    case 0x10: geometry.mode = words[0] & 3; break;
    case 0x11:
        if (geometry.mode == 0) { geometry.savedProjection = geometry.projection; geometry.projectionLevel = 1; }
        else
        {
            geometry.savedPosition[geometry.positionLevel & 31] = geometry.position;
            geometry.savedDirection[geometry.positionLevel & 31] = geometry.direction;
            geometry.positionLevel++;
        }
        break;
    case 0x12:
        if (geometry.mode == 0) { geometry.projection = geometry.savedProjection; geometry.projectionLevel = 0; }
        else
        {
            geometry.positionLevel = (geometry.positionLevel - (words[0] << 26 >> 26)) & 63;
            geometry.position = geometry.savedPosition[geometry.positionLevel & 31];
            geometry.direction = geometry.savedDirection[geometry.positionLevel & 31];
        }
        break;
    case 0x13:
        if (geometry.mode == 0) geometry.savedProjection = geometry.projection;
        else
        {
            geometry.savedPosition[words[0] & 31] = geometry.position;
            geometry.savedDirection[words[0] & 31] = geometry.direction;
        }
        break;
    case 0x14:
        if (geometry.mode == 0) geometry.projection = geometry.savedProjection;
        else
        {
            geometry.position = geometry.savedPosition[words[0] & 31];
            geometry.direction = geometry.savedDirection[words[0] & 31];
        }
        break;
    case 0x15: load(IDENTITY); break;
    case 0x16: case 0x17: load(matrixOf(command, words)); break;
    case 0x18: case 0x19: case 0x1a: apply(matrixOf(command, words)); break;
    case 0x1b:
    {
        // Scale affects the first three rows and never changes the direction matrix.
        Matrix& m = geometry.mode == 0 ? geometry.projection : geometry.position;
        for (int i = 0; i < 12; i++) m.m[i] = (long long)m.m[i] * words[i / 4] >> 12;
        break;
    }
    case 0x1c:
    {
        // Translation changes only the last row. Keep the original fixed-point rounding.
        auto translate = [&](Matrix& m) {
            for (int i = 0; i < 4; i++)
            {
                long long sum = (long long)m.m[12 + i] * 4096;
                for (int j = 0; j < 3; j++) sum += (long long)m.m[4 * j + i] * words[j];
                m.m[12 + i] = sum >> 12;
            }
        };
        translate(geometry.mode == 0 ? geometry.projection : geometry.position);
        if (geometry.mode == 2) translate(geometry.direction);
        break;
    }
    }
}

// The only matrix results the game asks for. Copy directly to its
// destination, retaining the usual tracking for writes to model memory.
extern "C" void func_020ca568(const void*, void*);
extern "C" void func_020ca528(const void*, void*);

// A skinning term only reads a saved bone. The projection is identity for
// this calculation and SubmitSkin replaces both live matrices before use.
extern "C" void ResolveBone(unsigned slot, const Nitro3DInvBindMatrix* bind, Nitro3DSSkinningInvBindMatrix* result)
{
    Matrix position = geometry.savedPosition[slot & 31];
    Matrix direction = geometry.savedDirection[slot & 31];
    multiply(position, matrixOf(0x19, bind->mat4x3.entries));
    multiply(direction, matrixOf(0x1a, bind->mat3x3.entries));
    func_020ca568(&position, &result->mat4x4);
    int normal[9];
    for (int i = 0; i < 9; ++i) normal[i] = direction.m[i + i / 3];
    func_020ca528(normal, &result->mat3x3);
}

extern "C" int func_020c54fc(void* destination)
{
    Matrix clip = clipMatrix();
    func_020ca568(&clip, destination);
    return 0;
}

extern "C" int func_020c552c(void* destination)
{
    int direction[9];
    for (int i = 0; i < 9; i++) direction[i] = geometry.direction.m[i / 3 * 4 + i % 3];
    func_020ca528(direction, destination);
    return 0;
}

// ---- what the game writes

#ifdef MODEL_ONLY
extern bool evaluatingBones;
#endif
static void write(unsigned int word)
{
#ifdef MODEL_ONLY
    if (evaluatingBones) return;
#endif
    if (gDrawing->length == sizeof gDrawing->words / 4) host_halt(5);
    gDrawing->words[gDrawing->length++] = word;
}

static void copyWords(const void* src, unsigned int count)
{
#ifdef MODEL_ONLY
    if (evaluatingBones) return;
#endif
    if (gDrawing->length + count > sizeof gDrawing->words / 4) host_halt(5);
    __builtin_memcpy(gDrawing->words + gDrawing->length, src, count * 4);
    gDrawing->length += count;
}

// Keep the field Hero's joint offsets for matching against the local ROM.
// All models update the same live matrices, whether or not a pose is captured.
static void transform(unsigned int op, const int* data, bool capture = false)
{
    const int count = wordsOf(op);
    if (count < 0) host_halt(6);
    write(op | count << 8);
    if (capture)
    {
        if (hero->transformCount < 32) hero->transforms[hero->transformCount] = gDrawing->length - hero->begin;
        hero->transformCount++;
    }
    if (count) copyWords(data, count);
    if (op < 0x20) runMatrixCommand(op, data);
}

void SubmitModelCommand(unsigned command, const void* parameters)
{
    transform(command, (const int*)parameters);
    if (command == 0x70) geometry.visible = isBoxInView((const int*)parameters);
    if (command == 0x50)
    {
        // The picture is complete.
        DrawList* done = gDrawing;
        gDrawing = gDrawn;
        gDrawn = done;
        gDrawing->length = 0;
        lighting = nullptr;
        heroSpans[gDrawing - gDrawLists] = {};
        gDrawnCount++;
    }
}

// Short lists embedded in a model can change matrices. Each group starts
// with up to four packed operations followed by their parameters in order.
extern "C" void SubmitDrawList(const unsigned* data, unsigned bytes)
{
    if (bytes & 3) host_halt(6);
    unsigned left = bytes / 4;
    while (left)
    {
        unsigned commands = *data++;
        --left;
        for (; commands; commands >>= 8)
        {
            const unsigned op = commands & 255;
            if (!op) continue;
            const unsigned count = wordsOf(op);
            if (count > left) host_halt(6);
            SubmitModelCommand(op, data);
            data += count;
            left -= count;
        }
    }
}

// The projection stack has one slot. Both position reads and billboards
// used to push, load identity, read the clip matrix, pop and select mode 2.
static void saveProjection()
{
    geometry.savedProjection = geometry.projection;
    geometry.projectionLevel = 0;
    geometry.mode = 2;
}

extern "C" void ReadModelView(Matrix4x4* view, unsigned nextMode)
{
    saveProjection();
    geometry.mode = nextMode;
    const unsigned commands[] = {0x110, 0, 0x11, 0x15, 0x112, 1, 0x110, nextMode};
    copyWords(commands, 8);
    __builtin_memcpy(view, &geometry.position, sizeof(*view));
}

void Nitro3D_GetCurrentPosDirMatrices(Matrix4x3* position, Matrix3x3* direction)
{
    Matrix4x4 view;
    ReadModelView(&view, 2);
    if (position) Mat4x4_ConvertTo4x3(&view, position);
    if (direction) func_020c552c(direction);
}

static bool heroModel(const Nitro3DModel* model)
{
    return hero && geometry.mode == 2 && (model == hero->body || model == hero->cloth);
}

extern "C" void SubmitSkin(const Nitro3DModel* model, const int* normal, const int* position, unsigned slot)
{
    // ResolveBone only reads saved bones. The temporary projection is
    // unobservable except for its saved slot and the browser command order.
    geometry.savedProjection = geometry.projection;
    geometry.mode = 2;
    const unsigned begin[] = {0x110, 0, 0x113, 1, 0x15, 0x110, 2};
    copyWords(begin, 7);
    const bool capture = heroModel(model);
    transform(0x17, normal, capture);
    write(0x110);
    write(1);
    geometry.mode = 1;
    transform(0x17, position, capture);
    const unsigned end[] = {0x110, 0, 0x114, 1, 0x110, 2};
    copyWords(end, 6);
    geometry.mode = 2;
    transform(0x13, (const int*)&slot);
}

// Child bones can compensate for the parent's scale. The model format
// specifies whether to scale the translation or submit it independently.
extern "C" void SubmitJoint(const Nitro3DModel* model, const BoneMatrixRenderData* joint, unsigned mode)
{
    const unsigned flags = joint->flags;
    const bool rotate = !(flags & 2);
    bool translate = !(flags & 4);
    const bool compensate = mode == 2 && !(flags & 0x18);
    if (compensate)
    {
        transform(0x1b, joint->scale_v2.array);
        if (translate)
        {
            int offset[3];
            const int* xyz = (const int*)&joint->translate;
            for (int i = 0; i < 3; i++) offset[i] = ((long long)xyz[i] * joint->scale_v1.array[i]) >> 12;
            transform(0x1c, offset);
            translate = false;
        }
    }
    else if (mode == 1 && (flags & 0x28) == 0x20)
    {
        if (translate) transform(0x1c, (const int*)&joint->translate);
        transform(0x1b, joint->scale_v1.array);
        translate = false;
    }
    const bool capture = (flags & 0x19) == 0x19 && heroModel(model);
    if (rotate) transform(translate ? 0x19 : 0x1a, joint->rotationMatrix.entries, capture);
    else if (translate) transform(0x1c, (const int*)&joint->translate, capture);
    if (compensate) transform(0x1b, joint->scale_v1.array);
    if (!(flags & 1)) transform(0x1b, joint->scale_v0.array);
}

// A material or effect may change any active register between two models.
// Reuse the submitted camera and lights, never the current register values.
static bool sameSetup(const Nitro3DRenderConfig* config)
{
    return lighting && !hero &&
        !__builtin_memcmp(lighting + 1, &config->projectionMatrix, 64) &&
        !__builtin_memcmp(lighting + 18, &config->viewMatrix, 48) &&
        !__builtin_memcmp(lighting + 31, config->lightVectors, 16) &&
        !__builtin_memcmp(lighting + 35, &config->diffuseAmbientArg, 16) &&
        !__builtin_memcmp(lighting + 39, config->lightColors, 16);
}

// Keep the game-visible matrix state, including direction before scale.
// The browser supplies the fixed mode changes and light register commands.
// Group parameters in chunks of at most 32 for sparse drawing deltas.
extern "C" void SubmitModelConfig(const Nitro3DRenderConfig* config)
{
    if (hero && hero->begin == gDrawing->length) captureMotion();
    if (sameSetup(config)) write(0xfe);
    else
    {
        lighting = gDrawing->words + gDrawing->length;
        write(0x10f4);
        copyWords(&config->projectionMatrix, 16);
        write(0xc17);
        copyWords(&config->viewMatrix, 12);
        write(0xcf4);
        copyWords(config->lightVectors, 4);
        copyWords(&config->diffuseAmbientArg, 4);
        copyWords(config->lightColors, 4);
    }
    write(0xc19);
    copyWords(&config->objectRotationPosition, 12);
    write(0x31b);
    copyWords(&config->objectScale, 3);
    write(0x12a);
    write(config->texImageParams);

    geometry.projection = matrixOf(0x16, (const int*)&config->projectionMatrix);
    geometry.mode = 2;
    // Position and direction are identical until the scale command.
    geometry.position = matrixOf(0x17, (const int*)&config->viewMatrix);
    multiply(geometry.position, matrixOf(0x19, (const int*)&config->objectRotationPosition));
    geometry.direction = geometry.position;
    runMatrixCommand(0x1b, (const int*)&config->objectScale);
}

// A model's box is tested after placement, before any material or mesh.
// The saved stack slot and the visibility bit remain readable by the game.
int Model3D::TestVisible()
{
    const int scale = rawInternalModel_->scale;
    const int factors[] = { scale, scale, scale };
    int box[3];
    __builtin_memcpy(box, &rawInternalModel_->bounds, sizeof box);
    const int one = 1;
    runMatrixCommand(0x11, nullptr);
    runMatrixCommand(0x1b, factors);
    geometry.visible = isBoxInView(box);
    runMatrixCommand(0x12, &one);

    // Only the saved slot and the empty primitive affect later draws.
    write(0xf7);
    return geometry.visible ? 2 : 0;
}

// These five material commands have no matrix or visibility side effects.
// Record them directly, in the same order as the packed FIFO submission.
void DrawMaterial(unsigned int diffuse, unsigned int specular, unsigned int polygon,
    unsigned int texture, unsigned int palette)
{
    const unsigned int words[] = { 0x130, diffuse, 0x131, specular, 0x129, polygon, 0x12a, texture, 0x12b, palette };
    copyWords(words, 10);
}

// The browser builds the texture matrix. Omitted animation components
// can contain stale data from a previous material, so send only active values.
extern "C" void SubmitTextureTransform(const MaterialRenderData* material, unsigned type)
{
    const unsigned flags = material->flags & 15;
    write(0x9f8);
    write(type << 4 | flags);
    write(material->materialWidth | (unsigned)material->materialHeight << 16);
    write(material->materialScaleX);
    write(material->materialScaleY);
    write(flags & 1 ? 4096 : material->extensionScaleX);
    write(flags & 1 ? 4096 : material->extensionScaleY);
    write(type == 1 || (flags & 2) ? 4096 << 16 :
        (unsigned short)material->rotationSine | (unsigned)material->rotationCosine << 16);
    write(flags & 4 ? 0 : material->translateX);
    write(flags & 4 ? 0 : material->translateY);
    geometry.mode = 2;
}

/** A list of commands that is drawn as it is: the client has it from the ROM. */
void DrawFromMemory(const void* list, unsigned int length)
{
    const unsigned int words[] = { DRAW_FROM_MEMORY | 2 << 8, (unsigned int)list, length };
    copyWords(words, 3);
}

// Leave the three saved slots exactly as a message draw would. A later
// matrix restore can still read them after the matching pops. The identity
// scale and the final scale inside the last push affect no saved matrix.
static void saveMessageMatrices(int x, int y, int z, int height)
{
    const int origin[] = { x << 12, y << 12, (z + 1024) << 12 };
    const int offset[] = { 0, height << 12, 0 };
    const int flip[] = { 4096, -4096, 4096 };
    const int one = 1;
    runMatrixCommand(0x11, nullptr);
    runMatrixCommand(0x1c, origin);
    runMatrixCommand(0x11, nullptr);
    runMatrixCommand(0x1c, offset);
    runMatrixCommand(0x1b, flip);
    runMatrixCommand(0x11, nullptr);
    for (int i = 0; i < 3; i++) runMatrixCommand(0x12, &one);
}

extern "C" void DrawMessageTexture(unsigned texture, unsigned palette)
{
    saveMessageMatrices(0, 116, 0, 128);
    write(0xfb | 2 << 8);
    write(texture);
    write(palette);
}

void DrawMessageGlyph(int x, int y, int z, unsigned int texture, unsigned int palette, int colour, int alpha, int top)
{
    saveMessageMatrices(x, y, z, 16);
    // In display order, using only the already visible letter's parameters.
    write(0xf3 | 8 << 8);
    write(x);
    write(y);
    write(z);
    write(texture);
    write(palette);
    write(colour);
    write(alpha);
    write(top);
}

// Commands execute synchronously. The game only waits for their results
// on hardware. One remaining caller mixes the flag bits into the RNG.
extern "C" unsigned int GeometrySeedBits()
{
    return geometry.seedFlags | (geometry.positionLevel & 31) << 8 |
        geometry.projectionLevel << 13 | geometry.visible << 1;
}

extern "C" int func_020c56b0(int* result)
{
    *result = geometry.visible ? 2 : 0;
    return 0;
}

static void resetStacks(bool identity, int projection, int position)
{
    Draw::mode(3);
    Draw::identity();
    Draw::mode(0);
    if (projection) Draw::pop(1);
    if (identity) Draw::identity();
    Draw::mode(2);
    Draw::pop(position & 31);
    Draw::identity();
}

extern "C" void ResetMatrixStacksToIdentity_020c537c()
{
    resetStacks(true, geometry.projectionLevel, geometry.positionLevel);
}

extern "C" void ResetMatrixStacks_020c5414()
{
    resetStacks(false, geometry.projectionLevel, geometry.positionLevel);
}

extern "C" void StartGeometry()
{
    // At initialization the game cleared both reported depths before resetting
    // the stack. Preserve the seed's FIFO, interrupt and stack flag bits.
    lighting = nullptr;
    geometry.seedFlags = 0x86008000;
    geometry.visible = false;
    resetStacks(true, 0, 0);
}

// A translated or scaled quad inside a single push only changes one saved
// matrix. A second pass of the same quad overwrites it with the same value.
static void saveQuadMatrix()
{
    const int one = 1;
    runMatrixCommand(0x11, nullptr);
    runMatrixCommand(0x12, &one);
}

// The server has already tested visibility and chosen this frame. Only
// the browser needs the four vertices, mirrored within the complete sprite.
extern "C" void DrawNPCPiece(unsigned texture, unsigned palette, unsigned polygon, unsigned style,
    unsigned position, unsigned dimensions, unsigned bounds)
{
    saveQuadMatrix();
    const unsigned words[] = { 0x7fd, texture, palette, polygon, style, position, dimensions, bounds };
    copyWords(words, 8);
}

extern "C" void BeginSky()
{
    const unsigned material[] = {0x130, 0, 0x131, 0, 0x12a, 0, 0x129, 0x1f00c0};
    copyWords(material, 8);
}

extern "C" void DrawSkyGradient(unsigned outer, unsigned inner, int scale, int center)
{
    saveQuadMatrix();
    write(0xfc | 3 << 8);
    write(outer | inner << 16);
    write(scale);
    write(center);
}

static bool spriteVisible(const SPRSprite& sprite)
{
    return sprite.initialized_ && sprite.unknown_84_1_ && sprite.alpha_ > 0;
}

// Even an animation with no loaded pieces saves the outer matrix. The
// rotating path also applies Y a second time inside the texture placement.
void SPRSprite::DrawAnimatedWithRotation(bool transparent0)
{
    if (!spriteVisible(*this)) return;
    const auto& frame = animations_[animationIdx_].frames[currentFrameIdx_];
    const int one = 1;
    transform(0x11, nullptr);
    const int position[] = { position_.x, position_.y, position_.z };
    const int scale[] = { scale_.x, scale_.y, scale_.z };
    transform(0x1c, position);
    transform(0x1b, scale);
    if (rotation_.z) transform(0x19, RotationMatrixZ(rotation_.z).entries);
    if (rotation_.y) transform(0x19, RotationMatrixY(rotation_.y).entries);
    if (rotation_.x) transform(0x19, RotationMatrixX(rotation_.x).entries);
    DrawTextureScaleRotateTranslate(frame.textureIndex, transparent0);
    transform(0x12, &one);
}

void SPRSprite::DrawAnimatedNoRotation(bool transparent0)
{
    if (!spriteVisible(*this) || !animations_) return;
    const auto& frame = animations_[animationIdx_].frames[currentFrameIdx_];
    const int one = 1;
    transform(0x11, nullptr);
    DrawTextureScaleTranslate(frame.textureIndex, transparent0);
    transform(0x12, &one);
}

// Every piece pushes and pops the same placement. Save that slot once,
// keeping a separate sprite command for each texture change.
static void drawPieces(const SPRSprite& sprite, const SPRSprite::TexturePiece* pieces, int count, bool transparent0)
{
    saveQuadMatrix();
    for (int i = 0; i < count; ++i)
    {
        const auto& image = pieces[i];
        write(0xf5 | 7 << 8);
        write(image.vramOffset);
        write(sprite.paletteVRAMOffset_);
        write(image.logDimensions | image.position << 16);
        write(sprite.textureFormat_ | transparent0 << 16);
        write(sprite.polygonID_);
        write(sprite.alpha_);
        write(sprite.tint_);
    }
}

void SPRSprite::DrawTexturePiece(TexturePiece* image, bool transparent0)
{
    drawPieces(*this, image, 1, transparent0);
}

template<typename Place>
static void drawTexture(const SPRSprite& sprite, int index, bool transparent0, Place place)
{
    if (!spriteVisible(sprite)) return;
    const auto& texture = sprite.textures_[index];
    if (!texture.pieces || !texture.numPieces) return;

    transform(0x11, nullptr);
    const unsigned material[] = { 0x130, 0x7fffffff, 0x131, 0x4210 };
    copyWords(material, 4);
    place(texture);
    drawPieces(sprite, texture.pieces, texture.numPieces, transparent0);
    const int one = 1;
    transform(0x12, &one);
}

void SPRSprite::DrawTextureScaleRotateTranslate(int index, bool transparent0)
{
    drawTexture(*this, index, transparent0, [this](const Texture& texture) {
        const int offset[] = { position_.x - (texture.width >> 1) * scale_.x, position_.y, position_.z };
        const int scale[] = { scale_.x, scale_.y, scale_.z };
        transform(0x1c, offset);
        if (rotation_.y) transform(0x19, RotationMatrixY(rotation_.y).entries);
        transform(0x1b, scale);
    });
}

void SPRSprite::DrawTextureScaleTranslate(int index, bool transparent0)
{
    drawTexture(*this, index, transparent0, [this](const Texture& texture) {
        const int offset[] = { position_.x, position_.y + texture.height * scale_.y, position_.z };
        const int scale[] = { scale_.x, -scale_.y, scale_.z };
        transform(0x1c, offset);
        transform(0x1b, scale);
    });
}

void SPRSprite::DrawTextureStatic(int index, bool transparent0)
{
    drawTexture(*this, index, transparent0, [](const Texture& texture) {
        const int offset[] = { -texture.width * 2048, 0, 0 };
        transform(0x1c, offset);
    });
}

struct WindowFrame
{
    SPRSprite tiles[8];
    struct Rect
    {
        short x, y, width, height;
        int state, unused, scaleX, scaleY;
        unsigned short tint;
    } *rect;
};

// The eight frame sprites are fixed single 8x8 tiles loaded by LoadMessageWindowSprites.
// Only their VRAM allocations, visibility and the window's tint vary.
extern "C" void DrawWindowFrame_0202f404(WindowFrame* frame, int border, int)
{
    const auto* rect = frame->rect;
    if (!rect || !rect->state) return;
    const int x = rect->x << 12, y = rect->y << 12;
    const int w = rect->width * rect->scaleX, h = rect->height * rect->scaleY;
    if (w < 0x8000 || h < 0x8000) return;

    unsigned visible = 0;
    int last = -1;
    unsigned offsets[16] = {};
    for (int i = 0; border && i < 8; i++)
    {
        auto& tile = frame->tiles[i];
        tile.tint_ = rect->tint;
        if (!spriteVisible(tile)) continue;
        const auto& texture = tile.textures_[0];
        if (!texture.pieces || !texture.numPieces) continue;
        visible |= 1 << i;
        last = i;
        offsets[2 * i] = texture.pieces->vramOffset;
        offsets[2 * i + 1] = tile.paletteVRAMOffset_;
    }
    write(0xf9 | 22 << 8);
    write(x);
    write(y);
    write(w);
    write(h);
    write(border ? rect->tint : 0);
    write(border ? 0x100 | visible : 0);
    copyWords(offsets, 16);

    // Every visible tile overwrites the same three stack slots. Only the
    // last survives, except in projection mode where nested pushes alias.
    if (last < 0) return saveQuadMatrix();
    for (int i = geometry.mode == 0 ? 0 : last; i <= last; i++)
    {
        if (!(visible & (1 << i))) continue;
        const bool horizontal = i == 1 || i == 5, vertical = i == 3 || i == 7;
        const int sx = horizontal ? (int)((w - 0x8000) / 6.0f) : 4096;
        const int sy = vertical ? (int)((h - 0x8000) / 6.0f) : 4096;
        const int origin[] = {
            x + (horizontal ? 0x3000 - (sx & ~4095) : i >= 2 && i <= 4 ? w - 0x7000 : -4096),
            y + (vertical ? 0x3000 - (sy & ~4095) : i >= 4 ? h - 0x7000 : -4096), 0x400000 };
        const int scale[] = { sx, sy, 4096 }, offset[] = { 0, 32768, 0 }, flip[] = { 4096, -4096, 4096 };
        const int one = 1;
        runMatrixCommand(0x11, nullptr);
        runMatrixCommand(0x1c, origin);
        runMatrixCommand(0x1b, scale);
        runMatrixCommand(0x11, nullptr);
        runMatrixCommand(0x1c, offset);
        runMatrixCommand(0x1b, flip);
        saveQuadMatrix();
        runMatrixCommand(0x12, &one);
        runMatrixCommand(0x12, &one);
    }
}

enum Fade { SceneFade, ChurchFade, MenuFade };

static void drawFade(Fade fade, unsigned int colour, int alpha)
{
    saveQuadMatrix();
    write(0xf6 | 3 << 8);
    write(fade);
    write(colour);
    write(alpha);
}

extern "C" void func_0207051c(void*, unsigned short colour, int alpha)
{
    drawFade(SceneFade, colour, alpha);
}

extern "C" void func_ov003_0215c270(void*, unsigned int colour, unsigned int alpha)
{
    drawFade(ChurchFade, colour, alpha);
}

extern "C" void DrawFadeQuad_ov023_021dacd4(void*, int colour, int alpha)
{
    drawFade(MenuFade, colour, alpha);
}

// A free billboard faces the camera directly. Scenery keeps its upright
// axis, shared across every billboard until the game requests a new one.
extern char gOffsetBoneName_020ee9b8[];
extern int data_020ef0e8;
static Vector3fix upright = {0, 4096, 0};

static void billboard(Nitro3DRenderCommandHandler* handler, bool free)
{
    handler->flags |= 0x40; // skip the SDK's default billboard
    if (handler->flags & 0x100) return;
    saveProjection();
    Matrix4x4 view;
    __builtin_memcpy(&view, &geometry.position, sizeof(view));
    Vector3fix origin = view.rows[3].xyz;
    Vector3fix basis;
    if (free)
    {
        basis = {Vector3fix_Length(&view.rows[0].xyz), Vector3fix_Length(&view.rows[1].xyz),
                 Vector3fix_Length(&view.rows[2].xyz)};
        auto& bones = handler->context->model->boneList;
        int index = Nitro3D_GetNameListIndex(&bones, gOffsetBoneName_020ee9b8);
        if (index >= 0 && fix32abs(origin.z) >= 4)
        {
            const auto* bone = bones.GetEntryFromu32Offset<Nitro3DBoneMatrix>(index);
            const auto* offset = (const Nitro3DBoneMatrix::Translation*)(bone + 1);
            int depth = (bone->flags & 1) ? 0 : FIX32_MULTIPLY(basis.z, offset->z);
            int slope = fix32_Divide(origin.x, origin.z);
            origin.x += FIX32_MULTIPLY(depth, slope);
        }
    }
    else
    {
        if (data_020ef0e8 && (view.rows[1].y || view.rows[1].z))
        {
            Vector3fix_Normalize(&view.rows[1].xyz, &upright);
            data_020ef0e8 = 0;
        }
        basis = upright;
    }
    write(0xfa | 7 << 8);
    write(free);
    copyWords(&basis, 3);
    copyWords(&origin, 3);
    // Keep the resulting matrix for future game-side reads.
    Matrix m = IDENTITY;
    if (free)
    {
        m.m[0] = basis.x;
        m.m[5] = basis.y;
        m.m[10] = basis.z;
    }
    else
    {
        m.m[4] = basis.x;
        m.m[5] = m.m[10] = basis.y;
        m.m[6] = basis.z;
        m.m[9] = -basis.z;
    }
    __builtin_memcpy(m.m + 12, &origin, sizeof(origin));
    load(m);
}

extern "C" void func_020e2fc0(Nitro3DRenderCommandHandler* handler) { billboard(handler, false); }
extern "C" void func_020e2fdc(Nitro3DRenderCommandHandler* handler) { billboard(handler, true); }

#if defined(DUAL) || defined(MODEL_ONLY)
extern int data_020f2270;
extern "C" __attribute__((import_module("env"), import_name("host_track"))) void host_track(unsigned, unsigned);
unsigned DrawingLength() { return gDrawing->length; }
void TrackReads(unsigned bone, unsigned count)
{
    if (count) host_track((unsigned)(gDrawing->words + gDrawing->length), count);
}
extern "C" __attribute__((import_module("env"), import_name("host_model"))) void host_model(const Nitro3DModel*, const Nitro3DRenderContext*, int, int, int,
    const Nitro3DRenderConfig*, const void*, const Vector3fix*, int, int, unsigned*, unsigned, bool);
extern "C" __attribute__((import_module("env"), import_name("host_model_end"))) void host_model_end(const unsigned*, unsigned);
extern "C" unsigned BeginModel(Nitro3DModel* model, Nitro3DRenderContext* context, int material, int mesh, int bind)
{
    auto* out = gDrawing->words + gDrawing->length;
#ifdef DUAL
    const bool resources = false;
#else
    const bool resources = true;
#endif
    host_model(model, context, material, mesh, bind, &g_nitro3DRenderConfig, &geometry, &upright,
        data_020ef0e8, data_020f2270, out, sizeof gDrawing->words / 4 - gDrawing->length, resources);
    gDrawing->length += 1 + (*out >> 8);
    return gDrawing->length;
}

extern "C" void EndModel(unsigned start)
{
    host_model_end(gDrawing->words + start, gDrawing->length - start);
    write(0xf2);
}
#endif
