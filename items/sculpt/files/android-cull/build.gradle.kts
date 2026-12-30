plugins { id("com.android.application") version "8.11.1" apply false }
val out = System.getenv("CULL_BUILD_DIR")   // build output on the Back Up drive, not the mini's small disk
if (out != null) subprojects { layout.buildDirectory.set(file("$out/${project.name}")) }
