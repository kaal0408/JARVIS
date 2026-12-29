

// Greeting
const greetingPattern =
    /^(hi|hii|hiii|hello|hey|hi jarvis|hello jarvis|hey jarvis|नमस्ते|नमस्कार|हेलो|हाय)[\s!.?]*$/i;

if (greetingPattern.test(command)) {
    respond(translations[lang].hello);
    return;
}
