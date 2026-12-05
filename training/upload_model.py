import sys

import requests
from roboflow import Roboflow
from roboflow.config import API_URL
from roboflow.util.model_processor import (
    ModelPackagingError,
    package_custom_weights,
    validate_model_type_for_project,
)

from utils import check_no_args, get_api_key, get_number, get_setting, to_path

DEFAULT_RUN = "runs/pothole"
WEIGHTS_FILE = "weights/best.pt"
MODEL_TYPE = "yolov11n"


def upload(api_key, workspace, project, version, bundle):
    url = f"{API_URL}/{workspace}/{project}/{version}/uploadModel"
    params = {"api_key": api_key, "modelType": bundle.model_type, "nocache": "true"}
    res = requests.get(url, params=params, timeout=60)
    if res.status_code == 429:
        sys.exit(f"{project} v{version} already has a trained model. Make a new dataset version and upload to that.")
    if not res.ok:
        sys.exit(f"Roboflow refused the upload ({res.status_code}): {res.text[:300]}")

    with open(bundle.archive_path, "rb") as f:
        res = requests.put(res.json()["url"], data=f, timeout=600)
    if not res.ok:
        sys.exit(f"Uploading the weights failed ({res.status_code}): {res.text[:300]}")


def main():
    check_no_args()

    workspace = get_setting("ROBOFLOW_WORKSPACE")
    project = get_setting("ROBOFLOW_PROJECT_ID")
    version = get_number("ROBOFLOW_MODEL_VERSION")
    run_dir = to_path(get_setting("UPLOAD_RUN", DEFAULT_RUN))

    if not (workspace and project and version):
        sys.exit("Set ROBOFLOW_WORKSPACE, ROBOFLOW_PROJECT_ID and ROBOFLOW_MODEL_VERSION in training/.env")

    weights = run_dir / WEIGHTS_FILE
    if not weights.is_file():
        sys.exit(f"Can't find {weights}. Did training finish?")

    api_key = get_api_key()
    if not api_key:
        sys.exit("No Roboflow API key found! Set ROBOFLOW_API_KEY or put it in training/.env")

    try:
        bundle = package_custom_weights(MODEL_TYPE, str(run_dir), WEIGHTS_FILE)
    except ModelPackagingError as e:
        sys.exit(f"Can't package {weights}: {e}")

    try:
        for warning in bundle.warnings:
            print(f"Warning: {warning}")

        question = f"Upload {weights} to {workspace}/{project} v{version} as {bundle.model_type}? [y/N] "
        if input(question).strip().lower() != "y":
            print("Nothing uploaded.")
            return

        rf_project = Roboflow(api_key=api_key).workspace(workspace).project(project)
        try:
            validate_model_type_for_project(bundle.model_type, rf_project.type, project)
            rf_project.version(version)
        except (ModelPackagingError, RuntimeError) as e:
            sys.exit(str(e))

        upload(api_key, workspace, project, version, bundle)
    finally:
        bundle.cleanup()


if __name__ == "__main__":
    main()
