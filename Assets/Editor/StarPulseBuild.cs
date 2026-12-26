using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class StarPulseBuild
{
    const string ScenePath = "Assets/Scenes/Flight.unity";

    [InitializeOnLoadMethod]
    static void InitializeProject()
    {
        EditorApplication.delayCall += () => {
            if (!File.Exists(ScenePath) && !EditorApplication.isPlayingOrWillChangePlaymode)
                CreateScene();
        };
    }

    [MenuItem("Star Pulse/Create flight scene")]
    public static void CreateScene()
    {
        Directory.CreateDirectory("Assets/Scenes");
        AssetDatabase.Refresh();
        if (File.Exists(ScenePath)) return;
        Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var camera = new GameObject("Flight camera", typeof(Camera)).GetComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color(.055f, .11f, .22f);
        new GameObject("Star Pulse").AddComponent<StarPulseGame>();
        EditorSceneManager.SaveScene(scene, ScenePath);
        AssetDatabase.Refresh();
    }

    [MenuItem("Star Pulse/Build WebGL")]
    public static void BuildWebGL()
    {
        CreateScene();
        PlayerSettings.productName = "Star Pulse";
        PlayerSettings.companyName = "Cloud Flight Studio";
        PlayerSettings.defaultWebScreenWidth = 960;
        PlayerSettings.defaultWebScreenHeight = 540;
        PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Disabled;
        Directory.CreateDirectory("Build");
        var options = new BuildPlayerOptions {
            scenes = new[] { ScenePath },
            locationPathName = "Build/WebGL",
            target = BuildTarget.WebGL,
            options = BuildOptions.None
        };
        BuildReport report = BuildPipeline.BuildPlayer(options);
        if (report.summary.result != BuildResult.Succeeded)
            throw new Exception("WebGL build failed: " + report.summary.result);
    }

    public static void BuildForCI()
    {
        try { BuildWebGL(); }
        catch (Exception error) {
            Debug.LogException(error);
            EditorApplication.Exit(1);
        }
    }
}
