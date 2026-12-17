/**
 * Custom Phaser 3 build: only the modules this game uses.
 *
 * vite.config.ts aliases the bare `phaser` import to this file, so `import Phaser from 'phaser'` keeps working in game
 * code and TypeScript types still come from the phaser package. Requiring a factory/creator/file-type module is what
 * registers `scene.add.<x>()`, `scene.make.<x>()` and `scene.load.<x>()`, and requiring a scene plugin is what installs
 * it on every scene (missing default plugins are skipped silently, e.g. `scene.lights`, `scene.physics`).
 *
 * Left out on purpose: Arcade/Matter physics (the game uses its own CharacterMotor), Sound (FEATURE_SOUND is false;
 * all audio is our Web Audio engine), the Gamepad plugin (we read navigator.getGamepads() directly), Tilemaps,
 * Particles, BitmapText, Mesh/Plane/Rope/Shader/Video/DOMElement, Curves/Paths, Actions, Lights, Facebook/Camera3D.
 *
 * Adding a new `Phaser.*` value, `add.*`, `make.*` or `load.*`/`loader.*` call means adding it here too:
 * tests/phaser-custom-build.test.ts fails when game code references something this namespace lacks.
 */

import CONST from 'phaser/src/const.js';

// Core
import Game from 'phaser/src/core/Game.js';
import Scene from 'phaser/src/scene/Scene.js';
import Scenes from 'phaser/src/scene/index.js';
import Scale from 'phaser/src/scale/index.js';
import BlendModes from 'phaser/src/renderer/BlendModes.js';
import ScaleModes from 'phaser/src/renderer/ScaleModes.js';
import Class from 'phaser/src/utils/Class.js';
import Events from 'phaser/src/events/index.js';

// Scene plugins (each module registers itself with PluginCache when imported)
import CameraScene2D from 'phaser/src/cameras/2d/index.js';
import Clock from 'phaser/src/time/Clock.js';
import TimerEvent from 'phaser/src/time/TimerEvent.js';
import TimeEvents from 'phaser/src/time/events/index.js';
import Tweens from 'phaser/src/tweens/index.js';
import DataManager from 'phaser/src/data/DataManager.js';
import DataManagerPlugin from 'phaser/src/data/DataManagerPlugin.js';
import Animations from 'phaser/src/animations/index.js';
import Textures from 'phaser/src/textures/index.js';

// Input: pointer (mouse + touch) and keyboard; no Gamepad plugin
import InputConst from 'phaser/src/input/const.js';
import InputEvents from 'phaser/src/input/events/index.js';
import InputManager from 'phaser/src/input/InputManager.js';
import InputPlugin from 'phaser/src/input/InputPlugin.js';
import InputPluginCache from 'phaser/src/input/InputPluginCache.js';
import Keyboard from 'phaser/src/input/keyboard/index.js';
import Mouse from 'phaser/src/input/mouse/index.js';
import Touch from 'phaser/src/input/touch/index.js';
import Pointer from 'phaser/src/input/Pointer.js';

// Loader: image, spritesheet and atlas (JSON hash, inline data for Map 1's prop atlas) file types only
import LoaderPlugin from 'phaser/src/loader/LoaderPlugin.js';
import LoaderEvents from 'phaser/src/loader/events/index.js';
import LoaderFile from 'phaser/src/loader/File.js';
import FileTypesManager from 'phaser/src/loader/FileTypesManager.js';
import AtlasJSONFile from 'phaser/src/loader/filetypes/AtlasJSONFile.js';
import ImageFile from 'phaser/src/loader/filetypes/ImageFile.js';
import SpriteSheetFile from 'phaser/src/loader/filetypes/SpriteSheetFile.js';

// Game objects. *Factory / *Creator modules export nothing: importing them registers scene.add.<x> / scene.make.<x>.
import DisplayList from 'phaser/src/gameobjects/DisplayList.js';
import UpdateList from 'phaser/src/gameobjects/UpdateList.js';
import GameObjectFactory from 'phaser/src/gameobjects/GameObjectFactory.js';
import GameObjectCreator from 'phaser/src/gameobjects/GameObjectCreator.js';
import GameObject from 'phaser/src/gameobjects/GameObject.js';
import GameObjectEvents from 'phaser/src/gameobjects/events/index.js';
import Components from 'phaser/src/gameobjects/components/index.js';
import Arc from 'phaser/src/gameobjects/shape/arc/Arc.js';
import 'phaser/src/gameobjects/shape/arc/ArcFactory.js';
import Container from 'phaser/src/gameobjects/container/Container.js';
import 'phaser/src/gameobjects/container/ContainerFactory.js';
import Graphics from 'phaser/src/gameobjects/graphics/Graphics.js';
import 'phaser/src/gameobjects/graphics/GraphicsFactory.js';
import 'phaser/src/gameobjects/graphics/GraphicsCreator.js';
import Image from 'phaser/src/gameobjects/image/Image.js';
import 'phaser/src/gameobjects/image/ImageFactory.js';
import Rectangle from 'phaser/src/gameobjects/shape/rectangle/Rectangle.js';
import 'phaser/src/gameobjects/shape/rectangle/RectangleFactory.js';
import Shape from 'phaser/src/gameobjects/shape/Shape.js';
import Sprite from 'phaser/src/gameobjects/sprite/Sprite.js';
import 'phaser/src/gameobjects/sprite/SpriteFactory.js';
import Text from 'phaser/src/gameobjects/text/Text.js';
import 'phaser/src/gameobjects/text/TextFactory.js';
import TileSprite from 'phaser/src/gameobjects/tilesprite/TileSprite.js';
import 'phaser/src/gameobjects/tilesprite/TileSpriteFactory.js';

// Display / Geom / Math / Utils helpers
import Color from 'phaser/src/display/color/index.js';
import Masks from 'phaser/src/display/mask/index.js';
import Point from 'phaser/src/geom/point/Point.js';
import GeomRectangle from 'phaser/src/geom/rectangle/Rectangle.js';
import Circle from 'phaser/src/geom/circle/Circle.js';
import Between from 'phaser/src/math/Between.js';
import Clamp from 'phaser/src/math/Clamp.js';
import DegToRad from 'phaser/src/math/DegToRad.js';
import FloatBetween from 'phaser/src/math/FloatBetween.js';
import Linear from 'phaser/src/math/Linear.js';
import RadToDeg from 'phaser/src/math/RadToDeg.js';
import Vector2 from 'phaser/src/math/Vector2.js';
import GetRandom from 'phaser/src/utils/array/GetRandom.js';
import Shuffle from 'phaser/src/utils/array/Shuffle.js';

const Phaser = {
  ...CONST,
  Animations,
  BlendModes,
  Cameras: { Scene2D: CameraScene2D },
  Class,
  Data: { DataManager, DataManagerPlugin },
  Display: { Color, Masks },
  Events,
  Game,
  GameObjects: {
    Arc,
    Components,
    Container,
    DisplayList,
    Events: GameObjectEvents,
    GameObject,
    GameObjectCreator,
    GameObjectFactory,
    Graphics,
    Image,
    Rectangle,
    Shape,
    Sprite,
    Text,
    TileSprite,
    UpdateList,
  },
  Geom: { Circle, Point, Rectangle: GeomRectangle },
  Input: {
    ...InputConst,
    Events: InputEvents,
    InputManager,
    InputPlugin,
    InputPluginCache,
    Keyboard,
    Mouse,
    Pointer,
    Touch,
  },
  Loader: {
    Events: LoaderEvents,
    File: LoaderFile,
    FileTypes: { AtlasJSONFile, ImageFile, SpriteSheetFile },
    FileTypesManager,
    LoaderPlugin,
  },
  Math: { Between, Clamp, DegToRad, FloatBetween, Linear, RadToDeg, Vector2 },
  Scale,
  ScaleModes,
  Scene,
  Scenes,
  Textures,
  Time: { Clock, Events: TimeEvents, TimerEvent },
  Tweens,
  Utils: { Array: { GetRandom, Shuffle } },
};

export default Phaser;
