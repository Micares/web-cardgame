// ImageStore talks to an S3-compatible object store for uploaded assets
// (card illustrations/sounds, user avatars).
package services

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"log"
	"mime"
	"os"
	"path/filepath"
	"strings"

	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/cors"
	"github.com/minio/minio-go/v7/pkg/credentials"
)

type ImageStore struct {
	client    *minio.Client
	bucket    string
	publicURL string
}

// NewImageStore builds a client from S3_* env vars. If S3_ENDPOINT or S3_BUCKET are unset, returns nil and logs a warning.
func NewImageStore() (*ImageStore, error) {
	endpoint := os.Getenv("S3_ENDPOINT")
	bucket := os.Getenv("S3_BUCKET")
	if endpoint == "" || bucket == "" {
		log.Println("storage: S3_ENDPOINT/S3_BUCKET not set, illustration upload disabled")
		return nil, nil
	}

	accessKey := os.Getenv("S3_ACCESS_KEY_ID")
	secretKey := os.Getenv("S3_SECRET_ACCESS_KEY")
	useSSL := os.Getenv("S3_USE_SSL") == "true"
	publicURL := strings.TrimSuffix(os.Getenv("S3_PUBLIC_URL"), "/")
	region := os.Getenv("S3_REGION") // R2 wants "auto"; MinIO/most S3 setups are fine unset

	client, err := minio.New(endpoint, &minio.Options{
		Creds:  credentials.NewStaticV4(accessKey, secretKey, ""),
		Secure: useSSL,
		Region: region,
	})
	if err != nil {
		return nil, fmt.Errorf("could not create S3 client: %w", err)
	}

	store := &ImageStore{client: client, bucket: bucket, publicURL: publicURL}
	store.ensureBucket(context.Background())
	return store, nil
}

// ensureBucket creates the bucket and makes it public-read if it doesn't
// exist yet. Mainly for MinIO, since R2's default is to allow public reads.
func (s *ImageStore) ensureBucket(ctx context.Context) {
	exists, err := s.client.BucketExists(ctx, s.bucket)
	if err != nil {
		log.Println("storage: could not reach bucket, illustration upload may fail:", err)
		return
	}
	if exists {
		return
	}
	if err := s.client.MakeBucket(ctx, s.bucket, minio.MakeBucketOptions{}); err != nil {
		log.Println("storage: could not create bucket:", err)
		return
	}
	policy := fmt.Sprintf(
		`{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::%s/*"]}]}`,
		s.bucket,
	)
	if err := s.client.SetBucketPolicy(ctx, s.bucket, policy); err != nil {
		log.Println("storage: could not set public-read bucket policy:", err)
	}

	corsConfig := cors.NewConfig([]cors.Rule{{
		AllowedOrigin: []string{"*"},
		AllowedMethod: []string{"GET"},
	}})
	if err := s.client.SetBucketCors(ctx, s.bucket, corsConfig); err != nil {
		log.Println("storage: could not set bucket CORS:", err)
	}
}
func (s *ImageStore) UploadCardIllustration(
	ctx context.Context, cardID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	return s.uploadAsset(ctx, "cards", cardID, filename, contentType, size, reader)
}

func (s *ImageStore) UploadCardSound(
	ctx context.Context, cardID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	return s.uploadAsset(ctx, "card-sounds", cardID, filename, contentType, size, reader)
}

func (s *ImageStore) UploadUserAvatar(
	ctx context.Context, userID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	return s.uploadAsset(ctx, "avatars", userID, filename, contentType, size, reader)
}

// assetPrefixes are the folders this store writes to, and the only ones DeleteAsset may touch.
var assetPrefixes = []string{"cards/", "card-sounds/", "avatars/"}

func (s *ImageStore) uploadAsset(
	ctx context.Context, prefix string, ownerID int64, filename, contentType string, size int64, reader io.Reader,
) (string, error) {
	ext := filepath.Ext(filename)
	if ext == "" {
		if exts, _ := mime.ExtensionsByType(contentType); len(exts) > 0 {
			ext = exts[0]
		}
	}
	// Every upload gets its own key, hence its own URL: reusing "cards/7.png"
	// let the browser and the frontend's caches keep showing the replaced file.
	suffix := make([]byte, 6)
	if _, err := rand.Read(suffix); err != nil {
		return "", err
	}
	key := fmt.Sprintf("%s/%d-%s%s", prefix, ownerID, hex.EncodeToString(suffix), ext)

	_, err := s.client.PutObject(ctx, s.bucket, key, reader, size, minio.PutObjectOptions{ContentType: contentType})
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("%s/%s", s.publicURL, key), nil
}

// DeleteAsset removes a file previously returned by one of the Upload methods.
// URLs that don't point into one of this store's folders are ignored.
func (s *ImageStore) DeleteAsset(ctx context.Context, assetURL string) error {
	key, ok := strings.CutPrefix(assetURL, s.publicURL+"/")
	if !ok || strings.Contains(key, "..") {
		return nil
	}
	for _, prefix := range assetPrefixes {
		if strings.HasPrefix(key, prefix) {
			return s.client.RemoveObject(ctx, s.bucket, key, minio.RemoveObjectOptions{})
		}
	}
	return nil
}
